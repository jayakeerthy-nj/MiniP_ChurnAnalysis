import { Request, Response } from "express";
import { organizationService } from "../services/organizationService.js";
import { canAccessState, canAccessBranch } from "../middleware/hierarchy.js";

export const organizationController = {
  async getHierarchy(req: Request, res: Response): Promise<void> {
    const tree = await organizationService.getHierarchyTree(req.orgScope!);
    res.json({ success: true, ...tree });
  },

  async getStates(req: Request, res: Response): Promise<void> {
    const states = await organizationService.getStates(req.orgScope!);
    res.json({ success: true, states });
  },

  async getStateById(req: Request, res: Response): Promise<void> {
    const { stateId } = req.params;
    if (!canAccessState(req.orgScope!, stateId)) {
      res.status(403).json({
        success: false,
        error: `Forbidden: Access to state ${stateId} is outside your organizational scope.`
      });
      return;
    }

    const detail = await organizationService.getStateDetail(stateId);
    if (!detail) {
      res.status(404).json({ success: false, error: `State ${stateId} not found` });
      return;
    }

    res.json({ success: true, ...detail });
  },

  async getBranches(req: Request, res: Response): Promise<void> {
    const requestedStateId = req.query.stateId as string | undefined;
    if (
      requestedStateId &&
      requestedStateId !== "ALL" &&
      ((req.orgScope!.level === "STATE" && requestedStateId !== req.orgScope!.stateId) ||
        (req.orgScope!.level === "BRANCH" && req.orgScope!.stateId && requestedStateId !== req.orgScope!.stateId))
    ) {
      res.status(403).json({
        success: false,
        error: `Forbidden: Cannot query branches for state ${requestedStateId}`
      });
      return;
    }

    const branches = await organizationService.getBranches(req.orgScope!, requestedStateId);
    res.json({ success: true, branches });
  },

  async getBranchById(req: Request, res: Response): Promise<void> {
    const { branchId } = req.params;
    const allowed = await canAccessBranch(req.orgScope!, branchId);
    if (!allowed) {
      res.status(403).json({
        success: false,
        error: `Forbidden: Access to branch ${branchId} is outside your organizational scope.`
      });
      return;
    }

    const detail = await organizationService.getBranchDetail(branchId);
    if (!detail) {
      res.status(404).json({ success: false, error: `Branch ${branchId} not found` });
      return;
    }

    res.json({ success: true, ...detail });
  }
};
