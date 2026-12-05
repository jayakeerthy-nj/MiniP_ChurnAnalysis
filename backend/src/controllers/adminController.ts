import { Request, Response } from "express";
import { User } from "../models/User.js";
import { AuditLog } from "../models/AuditLog.js";
import { ModelVersion } from "../models/ModelVersion.js";
import { State } from "../models/State.js";
import { Branch } from "../models/Branch.js";
import { mlClientService } from "../services/mlClientService.js";
import bcrypt from "bcryptjs";
import csv from "csv-parser";
import { Readable } from "stream";
import { logAudit } from "../middleware/audit.js";

export const adminController = {
  async getUsers(req: Request, res: Response): Promise<void> {
    const users = await User.find().select("-passwordHash").sort({ createdAt: -1 });
    res.json({ success: true, users });
  },

  async createUser(req: Request, res: Response): Promise<void> {
    const { name, email, password, role, hierarchyLevel, stateId, branchId } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ success: false, error: "Name, email and password are required" });
      return;
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      res.status(400).json({ success: false, error: "User already exists with this email" });
      return;
    }

    const validRoles = ["ADMIN", "ANALYST", "MANAGER"];
    const assignedRole = role ? String(role).toUpperCase() : "ANALYST";
    if (!validRoles.includes(assignedRole)) {
      res.status(400).json({ success: false, error: `Invalid role. Must be one of: ${validRoles.join(", ")}` });
      return;
    }

    // Hierarchy assignment: a scoped MANAGER must never silently default
    // to NATIONAL scope (Mongoose schema default) with null state/branch.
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
      const state = await State.findOne({ stateId: String(stateId) }).select("stateId");
      if (!state) {
        res.status(400).json({ success: false, error: `State ${stateId} not found` });
        return;
      }
      assignedStateId = state.stateId;
    } else if (assignedLevel === "BRANCH") {
      if (!branchId) {
        res.status(400).json({ success: false, error: "branchId is required for BRANCH-level users" });
        return;
      }
      const branch = await Branch.findOne({ branchId: String(branchId) }).select("branchId stateId");
      if (!branch) {
        res.status(400).json({ success: false, error: `Branch ${branchId} not found` });
        return;
      }
      if (stateId && String(stateId) !== branch.stateId) {
        res.status(400).json({ success: false, error: "branchId does not belong to the requested stateId" });
        return;
      }
      assignedBranchId = branch.branchId;
      assignedStateId = branch.stateId;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const userId = `USR-${Date.now().toString().slice(-6)}`;

    const newUser = await User.create({
      userId,
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      role: assignedRole,
      hierarchyLevel: assignedLevel,
      stateId: assignedStateId,
      branchId: assignedBranchId
    });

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
      user: {
        userId: newUser.userId,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        hierarchyLevel: newUser.hierarchyLevel,
        stateId: newUser.stateId,
        branchId: newUser.branchId,
        createdAt: newUser.createdAt
      }
    });
  },

  async getAuditLogs(req: Request, res: Response): Promise<void> {
    const parsedPage = parseInt(String(req.query.page || "1"), 10);
    const parsedLimit = parseInt(String(req.query.limit || "25"), 10);
    const page = Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage);
    const limit = Math.max(1, Math.min(100, Number.isNaN(parsedLimit) ? 25 : parsedLimit));
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find().sort({ timestamp: -1 }).skip(skip).limit(limit),
      AuditLog.countDocuments()
    ]);

    res.json({
      success: true,
      logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  },

  async getModelMonitoring(req: Request, res: Response): Promise<void> {
    const liveMetrics = await mlClientService.getMetrics();
    const savedVersions = await ModelVersion.find().sort({ trainingTimestamp: -1 });

    res.json({
      success: true,
      currentModel: liveMetrics?.modelVersions || savedVersions[0] || null,
      history: savedVersions
    });
  },

  async uploadDatasetCsv(req: Request, res: Response): Promise<void> {
    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file?.buffer?.length) {
      res.status(400).json({ success: false, error: "CSV file is required (multipart field: dataset)" });
      return;
    }

    // Real ingestion validation: parse the uploaded CSV and validate each row.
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
      const rowNum = idx + 2; // header is row 1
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
