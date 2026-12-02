import { Router } from "express";
import { simulatorController } from "../controllers/simulatorController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";

export const simulatorRouter = Router();

simulatorRouter.post("/simulate", authenticate, resolveHierarchyScope, simulatorController.simulate);
