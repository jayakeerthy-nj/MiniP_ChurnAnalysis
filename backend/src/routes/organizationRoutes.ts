import { Router } from "express";
import { organizationController } from "../controllers/organizationController.js";
import { authenticate } from "../middleware/auth.js";
import { resolveHierarchyScope } from "../middleware/hierarchy.js";

export const organizationRouter = Router();

organizationRouter.use(authenticate);
organizationRouter.use(resolveHierarchyScope);

organizationRouter.get("/hierarchy", organizationController.getHierarchy);
organizationRouter.get("/states", organizationController.getStates);
organizationRouter.get("/states/:stateId", organizationController.getStateById);
organizationRouter.get("/branches", organizationController.getBranches);
organizationRouter.get("/branches/:branchId", organizationController.getBranchById);
