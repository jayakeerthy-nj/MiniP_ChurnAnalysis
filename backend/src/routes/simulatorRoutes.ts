import { Router } from "express";
import { simulatorController } from "../controllers/simulatorController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";
import { requireRole } from "../middleware/rbac.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const simulatorRouter = Router();

simulatorRouter.post(
  "/simulate",
  authenticate,
  resolveHierarchyScope,
  requireRole(["ADMIN", "ANALYST"]),
  asyncHandler(simulatorController.simulate)
);
