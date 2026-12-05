import { Request, Response } from "express";
import { query } from "../config/db.js";
import { buildOrgWhere, customerFeaturesSelect } from "../db/mappers.js";
import { mlClientService } from "../services/mlClientService.js";
import { geminiService } from "../services/geminiService.js";
import { logAudit } from "../middleware/audit.js";
import { resolveScopedFilter, canAccessCustomer } from "../middleware/hierarchy.js";

const SORT_COLUMN_MAP: Record<string, string> = {
  customerId: "c.customer_id",
  name: "c.name",
  age: "c.age",
  city: "c.city",
  income: "c.income",
  creditScore: "c.credit_score",
  tenureMonths: "c.tenure_months",
  "features.currentBalance": "cf.current_balance",
  "features.numberOfProducts": "cf.number_of_products",
  "features.transactionsPerMonth": "cf.transactions_per_month",
  "features.engagementScore": "cf.engagement_score",
  "features.predictedChurnProb": "cf.predicted_churn_prob"
};

export const customerController = {
  async getCustomers(req: Request, res: Response): Promise<void> {
    const parsedPage = parseInt(String(req.query.page || "1"), 10);
    const parsedLimit = parseInt(String(req.query.limit || "15"), 10);
    const page = Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage);
    const limit = Math.max(1, Math.min(100, Number.isNaN(parsedLimit) ? 15 : parsedLimit));
    const offset = (page - 1) * limit;

    const {
      search, risk, segment, city, stateId, branchId,
      minBalance, maxBalance, minEngagement, maxEngagement, sortBy, sortOrder
    } = req.query;

    const scoped = await resolveScopedFilter(
      req.orgScope!,
      stateId as string | undefined,
      branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }

    const params: any[] = [];
    const clauses: string[] = [];

    if (risk && risk !== "ALL") {
      params.push(String(risk));
      clauses.push(`cf.predicted_risk_level = $${params.length}`);
    }
    if (segment !== undefined && segment !== "" && segment !== "ALL") {
      const segNum = parseInt(String(segment), 10);
      if (!Number.isNaN(segNum)) {
        params.push(segNum);
        clauses.push(`cf.cluster = $${params.length}`);
      }
    }
    if (city && city !== "ALL") {
      params.push(String(city));
      clauses.push(`c.city = $${params.length}`);
    }
    const minBalNum = minBalance !== undefined && minBalance !== "" ? Number(minBalance) : NaN;
    const maxBalNum = maxBalance !== undefined && maxBalance !== "" ? Number(maxBalance) : NaN;
    if (Number.isFinite(minBalNum)) {
      params.push(minBalNum);
      clauses.push(`cf.current_balance >= $${params.length}`);
    }
    if (Number.isFinite(maxBalNum)) {
      params.push(maxBalNum);
      clauses.push(`cf.current_balance <= $${params.length}`);
    }
    const minEngNum = minEngagement !== undefined && minEngagement !== "" ? Number(minEngagement) : NaN;
    const maxEngNum = maxEngagement !== undefined && maxEngagement !== "" ? Number(maxEngagement) : NaN;
    if (Number.isFinite(minEngNum)) {
      params.push(minEngNum);
      clauses.push(`cf.engagement_score >= $${params.length}`);
    }
    if (Number.isFinite(maxEngNum)) {
      params.push(maxEngNum);
      clauses.push(`cf.engagement_score <= $${params.length}`);
    }

    if (search) {
      const s = String(search).trim();
      if (s) {
        params.push(`%${s}%`);
        const p = `$${params.length}`;
        clauses.push(`(c.customer_id ILIKE ${p} OR c.name ILIKE ${p} OR c.city ILIKE ${p})`);
      }
    }

    const whereSql = buildOrgWhere(scoped.filter, "c", params, clauses);
    const sortCol = SORT_COLUMN_MAP[String(sortBy || "")] || "cf.predicted_churn_prob";
    const sortDir = sortOrder === "asc" ? "ASC" : "DESC";

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM customers c
      LEFT JOIN customer_features cf ON cf.customer_id = c.customer_id
      ${whereSql}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT
        c.customer_id AS "customerId",
        c.name,
        c.age,
        c.city,
        c.income,
        c.credit_score AS "creditScore",
        c.tenure_months AS "tenureMonths",
        c.account_status AS "accountStatus",
        c.state_id AS "stateId",
        c.branch_id AS "branchId",
        cf.current_balance AS "currentBalance",
        cf.number_of_products AS "numberOfProducts",
        cf.transactions_per_month AS "transactionsPerMonth",
        cf.engagement_score AS "engagementScore",
        cf.engagement_category AS "engagementCategory",
        cf.predicted_churn_prob AS "predictedChurnProb",
        cf.predicted_risk_level AS "predictedRiskLevel",
        cf.cluster,
        cf.unresolved_complaints AS "unresolvedComplaints"
      FROM customers c
      LEFT JOIN customer_features cf ON cf.customer_id = c.customer_id
      ${whereSql}
      ORDER BY ${sortCol} ${sortDir} NULLS LAST, c.customer_id ASC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const [countRes, dataRes] = await Promise.all([
      query<{ total: number }>(countQuery, params),
      query(dataQuery, dataParams)
    ]);

    const total = countRes.rows[0]?.total || 0;
    res.json({
      success: true,
      customers: dataRes.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  },

  async getCustomer360(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const custRes = await query(
      `SELECT
         customer_id AS "customerId",
         name,
         age,
         gender,
         income,
         occupation,
         city,
         credit_score AS "creditScore",
         tenure_months AS "tenureMonths",
         account_status AS "accountStatus",
         state_id AS "stateId",
         branch_id AS "branchId",
         created_at AS "createdAt",
         updated_at AS "updatedAt"
       FROM customers WHERE customer_id = $1 LIMIT 1`,
      [id]
    );
    const customer = custRes.rows[0];
    if (!customer) {
      res.status(404).json({ success: false, error: "Customer not found" });
      return;
    }
    if (!canAccessCustomer(req.orgScope!, customer)) {
      res.status(403).json({ success: false, error: "Forbidden: Customer belongs to a branch outside your organizational scope." });
      return;
    }

    const [featRes, accRes, txRes, compRes, digRes] = await Promise.all([
      query(`SELECT ${customerFeaturesSelect("cf")} FROM customer_features cf WHERE cf.customer_id = $1 LIMIT 1`, [id]),
      query(
        `SELECT account_id AS "accountId", customer_id AS "customerId", account_type AS "accountType", balance, opened_at AS "openedAt", status, branch
         FROM accounts WHERE customer_id = $1`,
        [id]
      ),
      query(
        `SELECT transaction_id AS "transactionId", customer_id AS "customerId", date, amount, transaction_type AS "transactionType", channel, category, merchant
         FROM transactions WHERE customer_id = $1 ORDER BY date DESC LIMIT 30`,
        [id]
      ),
      query(
        `SELECT complaint_id AS "complaintId", customer_id AS "customerId", category, severity, status, created_at AS "createdAt", resolved_at AS "resolvedAt", resolution_time AS "resolutionTime"
         FROM complaints WHERE customer_id = $1 ORDER BY created_at DESC`,
        [id]
      ),
      query(
        `SELECT interaction_id AS "interactionId", customer_id AS "customerId", date, platform, login_count AS "loginCount", session_duration AS "sessionDuration", feature_used AS "featureUsed"
         FROM digital_interactions WHERE customer_id = $1 ORDER BY date DESC LIMIT 40`,
        [id]
      )
    ]);

    const features = featRes.rows[0] || null;
    const accounts = accRes.rows;
    const transactions = txRes.rows;
    const complaints = compRes.rows;
    const digitalInteractions = digRes.rows;

    const modelId = (req.query.modelId || req.query.model) as string | undefined;
    let combinedModels: string[] | undefined = undefined;
    if (req.query.combinedModels) {
      combinedModels = Array.isArray(req.query.combinedModels)
        ? (req.query.combinedModels as string[])
        : String(req.query.combinedModels).split(",").map((s) => s.trim()).filter(Boolean);
    }

    let prediction = null;
    if (features) {
      try {
        prediction = await mlClientService.predictChurn(features, modelId, combinedModels);
      } catch (err: any) {
        console.warn("Prediction error in getCustomer360, falling back to default:", err.message);
        prediction = await mlClientService.predictChurn(features);
      }
    }

    const timeline = [];
    const latestDates = [
      transactions[0]?.date ? new Date(transactions[0].date).getTime() : 0,
      digitalInteractions[0]?.date ? new Date(digitalInteractions[0].date).getTime() : 0,
      complaints[0]?.createdAt ? new Date(complaints[0].createdAt).getTime() : 0
    ].filter((ts) => Number.isFinite(ts) && ts > 0);
    const now = latestDates.length > 0 ? new Date(Math.max(...latestDates)) : new Date();

    for (let m = 5; m >= 0; m--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - m + 1, 0, 23, 59, 59, 999);
      const monthName = monthStart.toLocaleString("default", { month: "short" });

      const txsInMonth = transactions.filter(
        (t) => new Date(t.date) >= monthStart && new Date(t.date) <= monthEnd
      );
      const digInMonth = digitalInteractions.filter(
        (d) => new Date(d.date) >= monthStart && new Date(d.date) <= monthEnd
      );
      const compInMonth = complaints.filter(
        (c) => new Date(c.createdAt) >= monthStart && new Date(c.createdAt) <= monthEnd
      );

      timeline.push({
        month: monthName,
        transactionCount: txsInMonth.length,
        transactionVolume: Math.round(txsInMonth.reduce((sum, t) => sum + Number(t.amount || 0), 0)),
        digitalLogins: digInMonth.length,
        complaints: compInMonth.length
      });
    }

    const mergedCustomer = {
      ...customer,
      ...(features || {})
    };

    const riskDrivers = prediction?.topRiskFactors
      ? [
          ...(prediction.topRiskFactors || []).map((f: any) => ({
            featureName: f.label || f.feature,
            impact: f.shapValue || 0.25
          })),
          ...(prediction.protectiveFactors || []).map((f: any) => ({
            featureName: f.label || f.feature,
            impact: f.shapValue || -0.2
          }))
        ]
      : [];

    if (req.user) {
      await logAudit({
        userId: req.user.userId,
        userName: req.user.name,
        role: req.user.role,
        action: "CUSTOMER_VIEW",
        resource: customer.customerId,
        metadata: { customerName: customer.name }
      });
    }

    res.json({
      success: true,
      customer: mergedCustomer,
      features,
      accounts,
      transactions,
      complaints,
      prediction,
      predictions: prediction,
      riskDrivers,
      timeline
    });
  },

  async getCustomerAiSummary(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const custRes = await query(
      `SELECT customer_id AS "customerId", name, age, city, occupation, tenure_months AS "tenureMonths", credit_score AS "creditScore", state_id AS "stateId", branch_id AS "branchId"
       FROM customers WHERE customer_id = $1 LIMIT 1`,
      [id]
    );
    const customer = custRes.rows[0];
    if (!customer) {
      res.status(404).json({ success: false, error: "Customer not found" });
      return;
    }
    if (!canAccessCustomer(req.orgScope!, customer)) {
      res.status(403).json({ success: false, error: "Forbidden: Customer belongs to a branch outside your organizational scope." });
      return;
    }

    const featRes = await query(
      `SELECT ${customerFeaturesSelect("cf")} FROM customer_features cf WHERE cf.customer_id = $1 LIMIT 1`,
      [id]
    );
    const features = featRes.rows[0] || {};
    const prediction = featRes.rows[0] ? await mlClientService.predictChurn(features) : null;

    const summary = await geminiService.generateCustomerInsight(
      customer,
      features,
      prediction || { churnProbability: 0.2, riskLevel: "LOW" }
    );

    res.json({ success: true, summary });
  },

  async predictCustomerLive(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const { modelId, combinedModels } = req.body;
    const custRes = await query<{ customerId: string; stateId: string | null; branchId: string | null }>(
      `SELECT customer_id AS "customerId", state_id AS "stateId", branch_id AS "branchId"
       FROM customers WHERE customer_id = $1 LIMIT 1`,
      [id]
    );
    const customer = custRes.rows[0];
    if (!customer) {
      res.status(404).json({ success: false, error: "Customer not found" });
      return;
    }
    if (!canAccessCustomer(req.orgScope!, customer)) {
      res.status(403).json({ success: false, error: "Forbidden: Customer belongs to a branch outside your organizational scope." });
      return;
    }

    const featRes = await query(
      `SELECT ${customerFeaturesSelect("cf")} FROM customer_features cf WHERE cf.customer_id = $1 LIMIT 1`,
      [id]
    );
    const features = featRes.rows[0];
    if (!features) {
      res.status(404).json({ success: false, error: "Customer features not found" });
      return;
    }

    try {
      const prediction = await mlClientService.predictChurn(features, modelId, combinedModels);
      const riskDrivers = prediction?.topRiskFactors
        ? [
            ...(prediction.topRiskFactors || []).map((f: any) => ({
              featureName: f.label || f.feature,
              impact: f.shapValue || 0.25
            })),
            ...(prediction.protectiveFactors || []).map((f: any) => ({
              featureName: f.label || f.feature,
              impact: f.shapValue || -0.2
            }))
          ]
        : [];

      res.json({ success: true, prediction, riskDrivers });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
};
