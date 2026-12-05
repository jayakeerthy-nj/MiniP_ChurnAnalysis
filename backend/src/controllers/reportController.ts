import { Request, Response } from "express";
import { Customer } from "../models/Customer.js";
import { CustomerFeatures } from "../models/CustomerFeatures.js";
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

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=Customer_Risk_Report.csv");
    res.write("Customer ID,Name,City,State ID,Branch ID,Age,Income,Credit Score,Tenure Months,Balance,Products,Transactions/Mo,Engagement Score,Risk Level,Churn Probability\n");

    // Stream all scoped customers in batches (no silent 500-row cap).
    let recordCount = 0;
    let batch: any[] = [];
    const flushBatch = async () => {
      if (!batch.length) return;
      const features = await CustomerFeatures.find({ customerId: { $in: batch.map((c) => c.customerId) } }).lean();
      const fMap = new Map(features.map((f) => [f.customerId, f]));
      for (const c of batch) {
        const f = fMap.get(c.customerId);
        res.write(`${escapeCsv(c.customerId)},${escapeCsv(c.name)},${escapeCsv(c.city)},${escapeCsv(c.stateId || "")},${escapeCsv(c.branchId || "")},${c.age},${c.income},${c.creditScore},${c.tenureMonths},${f?.currentBalance ?? 0},${f?.numberOfProducts ?? 1},${f?.transactionsPerMonth ?? 0},${f?.engagementScore ?? 50},${escapeCsv(f?.predictedRiskLevel || "MEDIUM")},${f?.predictedChurnProb ?? 0.3}\n`);
      }
      recordCount += batch.length;
      batch = [];
    };

    try {
      const cursor = Customer.find(scoped.filter).lean().cursor({ batchSize: 500 });
      for await (const doc of cursor) {
        batch.push(doc);
        if (batch.length >= 500) await flushBatch();
      }
      await flushBatch();
    } catch (err) {
      console.error("CSV export streaming failed:", err);
      res.end();
      return;
    }

    if (req.user) {
      await logAudit({
        userId: req.user.userId,
        userName: req.user.name,
        role: req.user.role,
        action: "REPORT_EXPORTED",
        resource: "CustomerRiskReport.csv",
        metadata: { scope: req.orgScope, filter: scoped.filter, recordCount }
      });
    }

    res.end();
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
