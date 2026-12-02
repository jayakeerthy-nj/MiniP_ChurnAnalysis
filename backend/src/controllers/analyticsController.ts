import { Request, Response } from "express";
import { analyticsService } from "../services/analyticsService.js";
import { hierarchicalAnalytics } from "../services/hierarchicalAnalytics.js";
import { geminiService } from "../services/geminiService.js";
import { mlClientService } from "../services/mlClientService.js";
import { resolveScopedFilter, canAccessState, canAccessBranch } from "../middleware/hierarchy.js";

export const analyticsController = {
  async getDashboard(req: Request, res: Response): Promise<void> {
    const model = (req.query.model as string) || "bankshield_hybrid";
    const combined = req.query.combined ? (req.query.combined as string).split(",") : undefined;
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }
    const data = await analyticsService.getDashboardOverview(model, combined, scoped.filter);
    res.json({ success: true, scope: req.orgScope, ...data });
  },

  async getRisk(req: Request, res: Response): Promise<void> {
    const model = (req.query.model as string) || "bankshield_hybrid";
    const combined = req.query.combined ? (req.query.combined as string).split(",") : undefined;
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }
    const data = await analyticsService.getRiskAnalytics(model, combined, scoped.filter);
    res.json({ success: true, scope: req.orgScope, ...data });
  },

  async getChurn(req: Request, res: Response): Promise<void> {
    const model = (req.query.model as string) || "bankshield_hybrid";
    const combined = req.query.combined ? (req.query.combined as string).split(",") : undefined;
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }
    const data = await analyticsService.getChurnAnalytics(model, combined, scoped.filter);
    res.json({ success: true, scope: req.orgScope, ...data });
  },

  async getSegments(req: Request, res: Response): Promise<void> {
    const segments = await analyticsService.getSegmentsAnalytics();
    res.json({ success: true, segments });
  },

  async getExecutiveBrief(req: Request, res: Response): Promise<void> {
    const model = (req.query.model as string) || "bankshield_hybrid";
    const scoped = await resolveScopedFilter(
      req.orgScope!,
      req.query.stateId as string | undefined,
      req.query.branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }
    const dashboard = await analyticsService.getDashboardOverview(model, undefined, scoped.filter);
    const churn = await analyticsService.getChurnAnalytics(model, undefined, scoped.filter);
    const brief = await geminiService.generateExecutiveBrief(
      dashboard.kpis,
      churn.correlationMatrix
    );
    res.json({ success: true, brief });
  },

  async getModels(req: Request, res: Response): Promise<void> {
    const catalog = await mlClientService.getAvailableModels();
    res.json({ success: true, ...catalog });
  },

  async getNational(req: Request, res: Response): Promise<void> {
    if (req.orgScope!.level !== "NATIONAL") {
      res.status(403).json({
        success: false,
        error: `Forbidden: National analytics restricted to NATIONAL hierarchy. Current level: ${req.orgScope!.level}`
      });
      return;
    }
    const model = (req.query.model as string) || "bankshield_hybrid";
    const combined = req.query.combined ? (req.query.combined as string).split(",") : undefined;
    const data = await hierarchicalAnalytics.getNationalAnalytics(model, combined);
    res.json({ success: true, ...data });
  },

  async getState(req: Request, res: Response): Promise<void> {
    const { stateId } = req.params;
    if (!canAccessState(req.orgScope!, stateId)) {
      res.status(403).json({
        success: false,
        error: `Forbidden: Access to state ${stateId} analytics is outside your organizational scope.`
      });
      return;
    }
    const model = (req.query.model as string) || "bankshield_hybrid";
    const combined = req.query.combined ? (req.query.combined as string).split(",") : undefined;
    const data = await hierarchicalAnalytics.getStateAnalytics(stateId, model, combined);
    if (!data) {
      res.status(404).json({ success: false, error: `State ${stateId} not found` });
      return;
    }
    res.json({ success: true, ...data });
  },

  async getBranch(req: Request, res: Response): Promise<void> {
    const { branchId } = req.params;
    const allowed = await canAccessBranch(req.orgScope!, branchId);
    if (!allowed) {
      res.status(403).json({
        success: false,
        error: `Forbidden: Access to branch ${branchId} analytics is outside your organizational scope.`
      });
      return;
    }
    const model = (req.query.model as string) || "bankshield_hybrid";
    const combined = req.query.combined ? (req.query.combined as string).split(",") : undefined;
    const data = await hierarchicalAnalytics.getBranchAnalytics(branchId, model, combined);
    if (!data) {
      res.status(404).json({ success: false, error: `Branch ${branchId} not found` });
      return;
    }
    res.json({ success: true, ...data });
  }
};
