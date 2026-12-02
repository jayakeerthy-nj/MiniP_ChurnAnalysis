import { Router } from "express";
import { recommendationController } from "../controllers/recommendationController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";

export const recommendationRouter = Router();

recommendationRouter.get("/", authenticate, resolveHierarchyScope, recommendationController.getRecommendations);
