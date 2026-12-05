import { Router } from "express";
import { reportController } from "../controllers/reportController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const reportRouter = Router();

reportRouter.use(authenticate);
reportRouter.use(resolveHierarchyScope);

reportRouter.get("/export/csv", asyncHandler(reportController.exportCustomerRiskCsv));
reportRouter.get("/summary", asyncHandler(reportController.getExecutiveSummaryReport));
