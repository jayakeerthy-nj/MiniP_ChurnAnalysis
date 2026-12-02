import { Request, Response } from "express";
import { mlClientService } from "../services/mlClientService.js";
import { CustomerFeatures } from "../models/CustomerFeatures.js";
import { Customer } from "../models/Customer.js";
import { canAccessCustomer } from "../middleware/hierarchy.js";

export const simulatorController = {
  async simulate(req: Request, res: Response): Promise<void> {
    const { customerId, originalFeatures, modifications, modelId, combinedModels } = req.body;

    let baseFeatures = originalFeatures;
    if (customerId) {
      const cust = await Customer.findOne({ customerId }).select("customerId stateId branchId");
      if (cust && !canAccessCustomer(req.orgScope!, cust)) {
        res.status(403).json({
          success: false,
          error: "Forbidden: Cannot run simulation on a customer outside your organizational scope."
        });
        return;
      }
      if (!baseFeatures) {
        const featDoc = await CustomerFeatures.findOne({ customerId });
        if (featDoc) {
          baseFeatures = featDoc.toObject();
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
