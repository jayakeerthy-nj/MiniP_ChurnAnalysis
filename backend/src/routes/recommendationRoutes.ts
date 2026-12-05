import { Router } from "express";
import { recommendationController } from "../controllers/recommendationController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const recommendationRouter = Router();

recommendationRouter.get("/", authenticate, resolveHierarchyScope, asyncHandler(recommendationController.getRecommendations));
