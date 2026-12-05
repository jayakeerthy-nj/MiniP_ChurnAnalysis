import { Request, Response } from "express";
import { query } from "../config/db.js";
import { customerFeaturesSelect } from "../db/mappers.js";
import { mlClientService } from "../services/mlClientService.js";
import { canAccessCustomer } from "../middleware/hierarchy.js";

export const simulatorController = {
  async simulate(req: Request, res: Response): Promise<void> {
    const { customerId, originalFeatures, modifications, modelId, combinedModels } = req.body;

    let baseFeatures = originalFeatures;
    if (customerId) {
      const custRes = await query<{ customerId: string; stateId: string | null; branchId: string | null }>(
        `SELECT customer_id AS "customerId", state_id AS "stateId", branch_id AS "branchId"
         FROM customers WHERE customer_id = $1 LIMIT 1`,
        [customerId]
      );
      const cust = custRes.rows[0];
      if (cust && !canAccessCustomer(req.orgScope!, cust)) {
        res.status(403).json({
          success: false,
          error: "Forbidden: Cannot run simulation on a customer outside your organizational scope."
        });
        return;
      }
      if (!baseFeatures) {
        const featRes = await query(
          `SELECT ${customerFeaturesSelect("cf")} FROM customer_features cf WHERE cf.customer_id = $1 LIMIT 1`,
          [customerId]
        );
        if (featRes.rows[0]) {
          baseFeatures = featRes.rows[0];
        }
      }
    }

    if (!baseFeatures) {
      res.status(400).json({ success: false, error: "Original features or valid customerId required" });
      return;
    }

    try {
      const result = await mlClientService.simulateIntervention(
        baseFeatures,
        modifications || {},
        modelId,
        combinedModels
      );
      res.json({ success: true, simulation: result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
};
