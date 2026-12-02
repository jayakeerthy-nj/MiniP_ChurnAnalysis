import { Router } from "express";
import { analyticsController } from "../controllers/analyticsController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";

export const analyticsRouter = Router();

analyticsRouter.get("/models", analyticsController.getModels);

analyticsRouter.use(authenticate);
analyticsRouter.use(resolveHierarchyScope);

analyticsRouter.get("/dashboard", analyticsController.getDashboard);
analyticsRouter.get("/risk", analyticsController.getRisk);
analyticsRouter.get("/churn", analyticsController.getChurn);
analyticsRouter.get("/segments", analyticsController.getSegments);
analyticsRouter.get("/executive-brief", analyticsController.getExecutiveBrief);

analyticsRouter.get("/national", analyticsController.getNational);
analyticsRouter.get("/state/:stateId", analyticsController.getState);
analyticsRouter.get("/branch/:branchId", analyticsController.getBranch);
