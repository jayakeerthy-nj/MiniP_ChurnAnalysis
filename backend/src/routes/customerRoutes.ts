import { Router } from "express";
import { customerController } from "../controllers/customerController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const customerRouter = Router();

customerRouter.use(authenticate);
customerRouter.use(resolveHierarchyScope);

customerRouter.get("/", asyncHandler(customerController.getCustomers));
customerRouter.get("/:id", asyncHandler(customerController.getCustomer360));
customerRouter.post("/:id/predict", asyncHandler(customerController.predictCustomerLive));
customerRouter.get("/:id/ai-summary", asyncHandler(customerController.getCustomerAiSummary));
