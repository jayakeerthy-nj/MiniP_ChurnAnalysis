import { Router } from "express";
import { reportController } from "../controllers/reportController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";

export const reportRouter = Router();

reportRouter.use(authenticate);
reportRouter.use(resolveHierarchyScope);

reportRouter.get("/export/csv", reportController.exportCustomerRiskCsv);
reportRouter.get("/summary", reportController.getExecutiveSummaryReport);
