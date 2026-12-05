import { Router } from "express";
import { organizationController } from "../controllers/organizationController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const organizationRouter = Router();

organizationRouter.use(authenticate);
organizationRouter.use(resolveHierarchyScope);

organizationRouter.get("/hierarchy", asyncHandler(organizationController.getHierarchy));
organizationRouter.get("/states", asyncHandler(organizationController.getStates));
organizationRouter.get("/states/:stateId", asyncHandler(organizationController.getStateById));
organizationRouter.get("/branches", asyncHandler(organizationController.getBranches));
organizationRouter.get("/branches/:branchId", asyncHandler(organizationController.getBranchById));
