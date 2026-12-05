import { Request, Response } from "express";
import { query } from "../config/db.js";
import { mlClientService } from "../services/mlClientService.js";
import bcrypt from "bcryptjs";
import csv from "csv-parser";
import { Readable } from "stream";
import { logAudit } from "../middleware/audit.js";

export const adminController = {
  async getUsers(req: Request, res: Response): Promise<void> {
    const result = await query(
      `SELECT
         user_id AS "userId",
         name,
         email,
         role,
         hierarchy_level AS "hierarchyLevel",
         state_id AS "stateId",
         branch_id AS "branchId",
         assigned_permissions AS "assignedPermissions",
         title,
         branch,
         created_at AS "createdAt"
       FROM users
       ORDER BY created_at DESC`
    );
    res.json({ success: true, users: result.rows });
  },

  async createUser(req: Request, res: Response): Promise<void> {
    const { name, email, password, role, hierarchyLevel, stateId, branchId } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ success: false, error: "Name, email and password are required" });
      return;
    }

    const normEmail = String(email).toLowerCase().trim();
    const existing = await query(`SELECT user_id FROM users WHERE email = $1 LIMIT 1`, [normEmail]);
    if (existing.rows.length > 0) {
      res.status(400).json({ success: false, error: "User already exists with this email" });
      return;
    }

    const validRoles = ["ADMIN", "ANALYST", "MANAGER"];
    const assignedRole = role ? String(role).toUpperCase() : "ANALYST";
    if (!validRoles.includes(assignedRole)) {
      res.status(400).json({ success: false, error: `Invalid role. Must be one of: ${validRoles.join(", ")}` });
      return;
    }

    const validLevels = ["NATIONAL", "STATE", "BRANCH"];
    let assignedLevel = hierarchyLevel ? String(hierarchyLevel).toUpperCase() : undefined;
    if (assignedLevel && !validLevels.includes(assignedLevel)) {
      res.status(400).json({ success: false, error: `Invalid hierarchyLevel. Must be one of: ${validLevels.join(", ")}` });
      return;
    }
    if (assignedRole === "ADMIN") {
      assignedLevel = "NATIONAL";
    } else if (!assignedLevel) {
      if (assignedRole === "MANAGER") {
        res.status(400).json({ success: false, error: "hierarchyLevel is required for MANAGER users (STATE or BRANCH with assigned state/branch)" });
        return;
      }
      assignedLevel = "NATIONAL";
    }

    let assignedStateId: string | null = null;
    let assignedBranchId: string | null = null;
    if (assignedLevel === "STATE") {
      if (!stateId) {
        res.status(400).json({ success: false, error: "stateId is required for STATE-level users" });
        return;
      }
      const stRes = await query<{ state_id: string }>(`SELECT state_id FROM states WHERE state_id = $1 LIMIT 1`, [String(stateId)]);
      if (stRes.rows.length === 0) {
        res.status(400).json({ success: false, error: `State ${stateId} not found` });
        return;
      }
      assignedStateId = stRes.rows[0].state_id;
    } else if (assignedLevel === "BRANCH") {
      if (!branchId) {
        res.status(400).json({ success: false, error: "branchId is required for BRANCH-level users" });
        return;
      }
      const brRes = await query<{ branch_id: string; state_id: string }>(
        `SELECT branch_id, state_id FROM branches WHERE branch_id = $1 LIMIT 1`,
        [String(branchId)]
      );
      if (brRes.rows.length === 0) {
        res.status(400).json({ success: false, error: `Branch ${branchId} not found` });
        return;
      }
      if (stateId && String(stateId) !== brRes.rows[0].state_id) {
        res.status(400).json({ success: false, error: "branchId does not belong to the requested stateId" });
        return;
      }
      assignedBranchId = brRes.rows[0].branch_id;
      assignedStateId = brRes.rows[0].state_id;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const userId = `USR-${Date.now().toString().slice(-6)}`;

    const insertRes = await query(
      `INSERT INTO users (user_id, name, email, password_hash, role, hierarchy_level, state_id, branch_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING user_id AS "userId", name, email, role, hierarchy_level AS "hierarchyLevel", state_id AS "stateId", branch_id AS "branchId", created_at AS "createdAt"`,
      [userId, name, normEmail, passwordHash, assignedRole, assignedLevel, assignedStateId, assignedBranchId]
    );
    const newUser = insertRes.rows[0];

    if (req.user) {
      await logAudit({
        userId: req.user.userId,
        userName: req.user.name,
        role: req.user.role,
        action: "USER_CREATED",
        resource: newUser.email,
        metadata: { assignedRole: newUser.role, hierarchyLevel: assignedLevel, stateId: assignedStateId, branchId: assignedBranchId }
      });
    }

    res.status(201).json({
      success: true,
      user: newUser
    });
  },

  async getAuditLogs(req: Request, res: Response): Promise<void> {
    const parsedPage = parseInt(String(req.query.page || "1"), 10);
    const parsedLimit = parseInt(String(req.query.limit || "25"), 10);
    const page = Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage);
    const limit = Math.max(1, Math.min(100, Number.isNaN(parsedLimit) ? 25 : parsedLimit));
    const offset = (page - 1) * limit;

    const [logsRes, countRes] = await Promise.all([
      query(
        `SELECT
           id,
           user_id AS "userId",
           user_name AS "userName",
           role,
           action,
           resource,
           timestamp,
           success,
           metadata
         FROM audit_logs
         ORDER BY timestamp DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
      query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM audit_logs`)
    ]);
    const total = countRes.rows[0]?.total || 0;

    res.json({
      success: true,
      logs: logsRes.rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  },

  async getModelMonitoring(req: Request, res: Response): Promise<void> {
    const [liveMetrics, savedRes] = await Promise.all([
      mlClientService.getMetrics(),
      query(
        `SELECT
           model_version AS "modelVersion",
           current_model AS "currentModel",
           training_timestamp AS "trainingTimestamp",
           dataset_size AS "datasetSize",
           features_count AS "featuresCount",
           evaluation_metrics AS "evaluationMetrics",
           feature_importance AS "featureImportance",
           silhouette_score AS "silhouetteScore"
         FROM model_versions
         ORDER BY training_timestamp DESC`
      )
    ]);

    res.json({
      success: true,
      currentModel: liveMetrics?.modelVersions || savedRes.rows[0] || null,
      history: savedRes.rows
    });
  },

  async uploadDatasetCsv(req: Request, res: Response): Promise<void> {
    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file?.buffer?.length) {
      res.status(400).json({ success: false, error: "CSV file is required (multipart field: dataset)" });
      return;
    }

    const rows: Record<string, string>[] = [];
    let parsed = true;
    await new Promise<void>((resolve, reject) => {
      Readable.from(file.buffer)
        .pipe(csv())
        .on("data", (row: Record<string, string>) => rows.push(row))
        .on("end", () => resolve())
        .on("error", (err: Error) => reject(err));
    }).catch(() => {
      parsed = false;
    });
    if (!parsed) {
      res.status(400).json({ success: false, error: "Could not parse uploaded file as CSV" });
      return;
    }

    const validationErrors: { row: number; column: string; error: string }[] = [];
    const seenIds = new Set<string>();
    let recordsRejected = 0;
    let missingValuesDetected = 0;
    let duplicatesDetected = 0;
    const validStatuses = new Set(["ACTIVE", "CHURNED", "DORMANT"]);

    rows.forEach((row, idx) => {
      const rowNum = idx + 2;
      let rowOk = true;
      const fail = (column: string, error: string) => {
        rowOk = false;
        validationErrors.push({ row: rowNum, column, error });
      };

      const customerId = String(row.customerId ?? "").trim();
      if (!customerId) {
        missingValuesDetected++;
        fail("customerId", "Missing required customer identifier");
      } else if (seenIds.has(customerId)) {
        duplicatesDetected++;
        fail("customerId", `Duplicate customer identifier ${customerId}`);
      } else {
        seenIds.add(customerId);
      }

      if ("creditScore" in row && String(row.creditScore ?? "").trim() !== "") {
        const creditScore = Number(row.creditScore);
        if (!Number.isFinite(creditScore)) fail("creditScore", `Non-numeric creditScore '${row.creditScore}'`);
        else if (creditScore < 0 || creditScore > 850) fail("creditScore", `Value ${creditScore} exceeds bureau maximum 850`);
      }

      if ("income" in row) {
        if (String(row.income ?? "").trim() === "") {
          missingValuesDetected++;
          fail("income", "Missing required numeric income field");
        } else if (!Number.isFinite(Number(row.income)) || Number(row.income) < 0) {
          fail("income", `Invalid income value '${row.income}'`);
        }
      }

      if ("accountStatus" in row && String(row.accountStatus ?? "").trim() !== "") {
        const status = String(row.accountStatus).trim().toUpperCase();
        if (!validStatuses.has(status)) fail("accountStatus", `Unrecognized status '${row.accountStatus}'`);
      }

      if (!rowOk) recordsRejected++;
    });

    const recordsReceived = rows.length;
    const recordsAccepted = recordsReceived - recordsRejected;
    const fileName = file.originalname || "uploaded_dataset.csv";

    if (req.user) {
      await logAudit({
        userId: req.user.userId,
        userName: req.user.name,
        role: req.user.role,
        action: "DATA_UPLOADED",
        resource: fileName,
        metadata: { recordsReceived, recordsAccepted, recordsRejected }
      });
    }

    res.json({
      success: true,
      message: `Validated ${recordsReceived} rows from ${fileName}: ${recordsAccepted} accepted, ${recordsRejected} rejected.`,
      summary: {
        recordsReceived,
        recordsAccepted,
        recordsRejected,
        missingValuesDetected,
        duplicatesDetected,
        validationErrors: validationErrors.slice(0, 20)
      }
    });
  }
};
