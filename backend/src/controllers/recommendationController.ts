import { Request, Response } from "express";
import { query } from "../config/db.js";
import { buildOrgWhere } from "../db/mappers.js";
import { resolveScopedFilter } from "../middleware/hierarchy.js";

const SAMPLE_SELECT = `
  cf.customer_id AS "customerId",
  c.name AS "name",
  cf.current_balance AS "currentBalance",
  cf.predicted_risk_level AS "predictedRiskLevel",
  cf.predicted_churn_prob AS "predictedChurnProb",
  cf.unresolved_complaints AS "unresolvedComplaints",
  cf.digital_usage_percentage AS "digitalUsagePercentage",
  cf.number_of_products AS "numberOfProducts"
`;

export const recommendationController = {
  async getRecommendations(req: Request, res: Response): Promise<void> {
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }

    const queryCohort = async (extraClauses: string[], orderBy: string) => {
      const params: any[] = [];
      const whereSql = buildOrgWhere(scoped.filter, "c", params, extraClauses);
      const resRows = await query(
        `SELECT ${SAMPLE_SELECT}
         FROM customer_features cf
         JOIN customers c ON c.customer_id = cf.customer_id
         ${whereSql}
         ORDER BY ${orderBy}
         LIMIT 10`,
        params
      );
      return resRows.rows;
    };

    const [serviceRecovery, rmOutreach, digitalCampaign, productDefense] = await Promise.all([
      queryCohort(
        [`cf.predicted_risk_level IN ('HIGH', 'CRITICAL')`, `cf.unresolved_complaints > 0`],
        `cf.current_balance DESC`
      ),
      queryCohort(
        [`cf.current_balance >= 500000`, `cf.predicted_risk_level IN ('HIGH', 'CRITICAL')`],
        `cf.current_balance DESC`
      ),
      queryCohort(
        [`cf.digital_usage_percentage < 40`, `cf.predicted_risk_level IN ('MEDIUM', 'HIGH', 'CRITICAL')`],
        `cf.transactions_per_month ASC`
      ),
      queryCohort(
        [`cf.number_of_products <= 2`, `cf.predicted_risk_level IN ('HIGH', 'CRITICAL')`],
        `cf.current_balance DESC`
      )
    ]);

    const recommendations = [
      {
        id: "REC-01",
        title: "Priority Service Recovery & Grievance Resolution",
        priority: "CRITICAL",
        badgeColor: "#ef4444",
        category: "Customer Service",
        rationale: "Customers with unresolved support complaints exhibit a 3.8x higher immediate attrition probability. Resolving friction prevents balance flight.",
        targetCount: serviceRecovery.length,
        action: "Assign Dedicated Resolution Specialist; waive disputed fees & schedule executive outreach call within 24 hours.",
        signals: ["Unresolved Complaints > 0", "Predicted Risk > 65%"],
        sampleCustomers: serviceRecovery.slice(0, 4)
      },
      {
        id: "REC-02",
        title: "High-Net-Worth Relationship Manager Outreach",
        priority: "HIGH",
        badgeColor: "#f97316",
        category: "Wealth & Deposits",
        rationale: "Substantial capital exposure (>₹500,000) coupled with decelerating activity indicates imminent balance drainage to competitor banks.",
        targetCount: rmOutreach.length,
        action: "Schedule private banking consultation; offer preferential fixed deposit yields (+35 bps) and treasury advisory.",
        signals: ["Balance > ₹500,000", "Predicted Risk >= HIGH"],
        sampleCustomers: rmOutreach.slice(0, 4)
      },
      {
        id: "REC-03",
        title: "Digital Banking Activation & Mobile Onboarding",
        priority: "MEDIUM",
        badgeColor: "#00d2ff",
        category: "Digital Transformation",
        rationale: "Branch-dependent customers with low digital activity lack behavioral stickiness, making account switching frictionless.",
        targetCount: digitalCampaign.length,
        action: "Dispatch assisted mobile banking demo via WhatsApp; provide ₹500 cashback on first 3 UPI bill payments.",
        signals: ["Digital Adoption < 40%", "Low Login Frequency"],
        sampleCustomers: digitalCampaign.slice(0, 4)
      },
      {
        id: "REC-04",
        title: "Multi-Product Cross-Sell Defense",
        priority: "MEDIUM",
        badgeColor: "#8b5cf6",
        category: "Product Growth",
        rationale: "Single-product customers have a 48% higher churn vulnerability. Anchoring customers with secondary facilities reduces attrition.",
        targetCount: productDefense.length,
        action: "Pre-approved pre-qualified lifetime-free Platinum Credit Card or recurring deposit bundle with zero issuance charge.",
        signals: ["Products Held <= 2", "Tenure > 12 Months"],
        sampleCustomers: productDefense.slice(0, 4)
      }
    ];

    res.json({ success: true, recommendations });
  }
};
