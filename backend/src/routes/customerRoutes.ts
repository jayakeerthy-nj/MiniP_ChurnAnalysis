import { Router } from "express";
import { customerController } from "../controllers/customerController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";

export const customerRouter = Router();

customerRouter.use(authenticate);
customerRouter.use(resolveHierarchyScope);

customerRouter.get("/", customerController.getCustomers);
customerRouter.get("/:id", customerController.getCustomer360);
customerRouter.post("/:id/predict", customerController.predictCustomerLive);
customerRouter.get("/:id/ai-summary", customerController.getCustomerAiSummary);
