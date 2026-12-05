import { Router } from "express";
import { analyticsController } from "../controllers/analyticsController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";
import { requireRole } from "../middleware/rbac.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const analyticsRouter = Router();

analyticsRouter.get("/models", asyncHandler(analyticsController.getModels));

analyticsRouter.use(authenticate);
analyticsRouter.use(resolveHierarchyScope);

analyticsRouter.get("/dashboard", asyncHandler(analyticsController.getDashboard));
analyticsRouter.get("/risk", asyncHandler(analyticsController.getRisk));
analyticsRouter.get("/churn", asyncHandler(analyticsController.getChurn));
analyticsRouter.get("/segments", requireRole(["ADMIN", "ANALYST"]), asyncHandler(analyticsController.getSegments));
analyticsRouter.get("/executive-brief", asyncHandler(analyticsController.getExecutiveBrief));

analyticsRouter.get("/national", asyncHandler(analyticsController.getNational));
analyticsRouter.get("/state/:stateId", asyncHandler(analyticsController.getState));
analyticsRouter.get("/branch/:branchId", asyncHandler(analyticsController.getBranch));
