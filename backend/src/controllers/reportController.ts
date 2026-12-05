import { Request, Response } from "express";
import { query } from "../config/db.js";
import { buildOrgWhere } from "../db/mappers.js";
import { analyticsService } from "../services/analyticsService.js";
import { logAudit } from "../middleware/audit.js";
import { resolveScopedFilter } from "../middleware/hierarchy.js";

export const reportController = {
  async exportCustomerRiskCsv(req: Request, res: Response): Promise<void> {
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }

    const escapeCsv = (val: unknown): string => {
      const str = String(val ?? "").replace(/"/g, '""');
      return `"${str}"`;
    };

    const BATCH_SIZE = 500;
    let lastCustomerId = "";
    let totalExported = 0;
    let clientClosed = false;
    res.on("close", () => {
      clientClosed = true;
    });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=Customer_Risk_Report.csv");
    res.write("Customer ID,Name,City,State ID,Branch ID,Age,Income,Credit Score,Tenure Months,Balance,Products,Transactions/Mo,Engagement Score,Risk Level,Churn Probability\n");

    while (!clientClosed) {
      const params: any[] = [];
      const extraConditions = lastCustomerId ? [`c.customer_id > $${params.length + 1}`] : [];
      if (lastCustomerId) {
        params.push(lastCustomerId);
      }
      const whereSql = buildOrgWhere(scoped.filter, "c", params, extraConditions);
      params.push(BATCH_SIZE);
      const limitParam = `$${params.length}`;

      const batchRes = await query(
        `SELECT
           c.customer_id AS "customerId",
           c.name,
           c.city,
           c.state_id AS "stateId",
           c.branch_id AS "branchId",
           c.age,
           c.income,
           c.credit_score AS "creditScore",
           c.tenure_months AS "tenureMonths",
           COALESCE(cf.current_balance, 0) AS "currentBalance",
           COALESCE(cf.number_of_products, 1) AS "numberOfProducts",
           COALESCE(cf.transactions_per_month, 0) AS "transactionsPerMonth",
           COALESCE(cf.engagement_score, 50) AS "engagementScore",
           COALESCE(cf.predicted_risk_level, 'MEDIUM') AS "predictedRiskLevel",
           COALESCE(cf.predicted_churn_prob, 0.3) AS "predictedChurnProb"
         FROM customers c
         LEFT JOIN customer_features cf ON cf.customer_id = c.customer_id
         ${whereSql}
         ORDER BY c.customer_id ASC
         LIMIT ${limitParam}`,
        params
      );

      if (batchRes.rows.length === 0) break;

      const chunk = batchRes.rows
        .map((row) =>
          `${escapeCsv(row.customerId)},${escapeCsv(row.name)},${escapeCsv(row.city)},${escapeCsv(row.stateId || "")},${escapeCsv(row.branchId || "")},${row.age},${row.income},${row.creditScore},${row.tenureMonths},${row.currentBalance},${row.numberOfProducts},${row.transactionsPerMonth},${row.engagementScore},${escapeCsv(row.predictedRiskLevel)},${row.predictedChurnProb}\n`
        )
        .join("");

      res.write(chunk);
      totalExported += batchRes.rows.length;
      lastCustomerId = batchRes.rows[batchRes.rows.length - 1].customerId;

      if (batchRes.rows.length < BATCH_SIZE) break;
    }

    if (req.user) {
      await logAudit({
        userId: req.user.userId,
        userName: req.user.name,
        role: req.user.role,
        action: "REPORT_EXPORTED",
        resource: "CustomerRiskReport.csv",
        metadata: { scope: req.orgScope, filter: scoped.filter, recordCount: totalExported }
      });
    }

    if (!clientClosed) {
      res.end();
    }
  },

  async getExecutiveSummaryReport(req: Request, res: Response): Promise<void> {
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }

    const [dashboard, risk, churn, segments] = await Promise.all([
      analyticsService.getDashboardOverview("bankshield_hybrid", undefined, scoped.filter),
      analyticsService.getRiskAnalytics("bankshield_hybrid", undefined, scoped.filter),
      analyticsService.getChurnAnalytics("bankshield_hybrid", undefined, scoped.filter),
      analyticsService.getSegmentsAnalytics()
    ]);

    res.json({
      success: true,
      scope: req.orgScope,
      report: {
        title: "Executive Banking Risk & Churn Intelligence Brief",
        generatedAt: new Date().toISOString(),
        scopeLevel: req.orgScope?.level || "NATIONAL",
        stateId: req.orgScope?.stateId || null,
        branchId: req.orgScope?.branchId || null,
        kpis: dashboard.kpis,
        modelInfo: dashboard.modelInfo,
        riskDistribution: dashboard.riskDistribution,
        riskByAge: risk.riskByAge,
        riskByProducts: risk.riskByProducts,
        churnDrivers: churn.correlationMatrix,
        segments
      }
    });
  }
};
