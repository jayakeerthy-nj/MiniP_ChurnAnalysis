import { Request, Response, NextFunction } from "express";
import { query } from "../config/db.js";
import { OrgScope } from "./auth.js";

/**
 * Resolves the authenticated user's organizational scope from their JWT / user record.
 * Never trusts URL params or request body to widen scope.
 */
export const resolveHierarchyScope = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ success: false, error: "Unauthenticated" });
    return;
  }

  let level = req.user.hierarchyLevel;
  if (!level) {
    if (req.user.branchId) level = "BRANCH";
    else if (req.user.stateId) level = "STATE";
    else level = "NATIONAL";
  }

  if (level === "STATE" && !req.user.stateId) {
    res.status(403).json({ success: false, error: "Forbidden: State-level account has no assigned stateId" });
    return;
  }
  if (level === "BRANCH" && !req.user.branchId) {
    res.status(403).json({ success: false, error: "Forbidden: Branch-level account has no assigned branchId" });
    return;
  }

  req.orgScope = {
    level,
    stateId: req.user.stateId || null,
    branchId: req.user.branchId || null
  };

  next();
};

/**
 * Restricts an endpoint to specific hierarchy levels (e.g. NATIONAL only).
 */
export const requireHierarchy = (allowedLevels: Array<"NATIONAL" | "STATE" | "BRANCH">) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const scope = req.orgScope;
    if (!scope) {
      res.status(401).json({ success: false, error: "Organizational scope not resolved" });
      return;
    }
    if (!allowedLevels.includes(scope.level)) {
      res.status(403).json({
        success: false,
        error: `Forbidden: Access restricted to [${allowedLevels.join(", ")}] hierarchy. Current level: ${scope.level}`
      });
      return;
    }
    next();
  };
};

export interface ScopedQueryResult {
  allowed: boolean;
  error?: string;
  filter: Record<string, string>;
}

/**
 * Computes a scoped organizational filter `{ stateId?, branchId? }` that strictly enforces
 * the authenticated user's scope while allowing downward drill-down for higher levels.
 */
export async function resolveScopedFilter(
  scope: OrgScope,
  requestedStateId?: string,
  requestedBranchId?: string
): Promise<ScopedQueryResult> {
  const filter: Record<string, string> = {};

  if (scope.level === "NATIONAL") {
    if (requestedStateId && requestedStateId !== "ALL") {
      filter.stateId = requestedStateId;
    }
    if (requestedBranchId && requestedBranchId !== "ALL") {
      if (filter.stateId) {
        const res = await query<{ state_id: string }>(
          `SELECT state_id FROM branches WHERE branch_id = $1 LIMIT 1`,
          [requestedBranchId]
        );
        const br = res.rows[0];
        if (br && br.state_id !== filter.stateId) {
          return { allowed: false, error: "Branch does not belong to the requested state", filter: {} };
        }
      }
      filter.branchId = requestedBranchId;
    }
    return { allowed: true, filter };
  }

  if (scope.level === "STATE") {
    if (requestedStateId && requestedStateId !== "ALL" && requestedStateId !== scope.stateId) {
      return {
        allowed: false,
        error: `Forbidden: State scope (${scope.stateId}) cannot access state ${requestedStateId}`,
        filter: {}
      };
    }
    filter.stateId = scope.stateId!;
    if (requestedBranchId && requestedBranchId !== "ALL") {
      const res = await query<{ state_id: string }>(
        `SELECT state_id FROM branches WHERE branch_id = $1 LIMIT 1`,
        [requestedBranchId]
      );
      const br = res.rows[0];
      if (!br || br.state_id !== scope.stateId) {
        return {
          allowed: false,
          error: `Forbidden: Branch ${requestedBranchId} is outside your assigned state (${scope.stateId})`,
          filter: {}
        };
      }
      filter.branchId = requestedBranchId;
    }
    return { allowed: true, filter };
  }

  // BRANCH level
  if (requestedStateId && requestedStateId !== "ALL" && scope.stateId && requestedStateId !== scope.stateId) {
    return {
      allowed: false,
      error: `Forbidden: Branch scope (${scope.branchId}) cannot access state ${requestedStateId}`,
      filter: {}
    };
  }
  if (requestedBranchId && requestedBranchId !== "ALL" && requestedBranchId !== scope.branchId) {
    return {
      allowed: false,
      error: `Forbidden: Branch scope (${scope.branchId}) cannot access branch ${requestedBranchId}`,
      filter: {}
    };
  }
  filter.branchId = scope.branchId!;
  if (scope.stateId) filter.stateId = scope.stateId;
  return { allowed: true, filter };
}

/**
 * Verifies if the authenticated user can access a specific stateId.
 */
export function canAccessState(scope: OrgScope, targetStateId: string): boolean {
  if (scope.level === "NATIONAL") return true;
  if (scope.level === "STATE") return scope.stateId === targetStateId;
  return false; // Branch users cannot view state-level rollups
}

/**
 * Verifies if the authenticated user can access a specific branchId.
 */
export async function canAccessBranch(scope: OrgScope, targetBranchId: string): Promise<boolean> {
  if (scope.level === "NATIONAL") return true;
  if (scope.level === "BRANCH") return scope.branchId === targetBranchId;
  // STATE level: branch must belong to scope.stateId
  const res = await query<{ state_id: string }>(
    `SELECT state_id FROM branches WHERE branch_id = $1 LIMIT 1`,
    [targetBranchId]
  );
  const branch = res.rows[0];
  return !!branch && branch.state_id === scope.stateId;
}

/**
 * Verifies if the authenticated user can access a specific customer record.
 */
export function canAccessCustomer(
  scope: OrgScope,
  customer: { stateId?: string | null; branchId?: string | null }
): boolean {
  if (scope.level === "NATIONAL") return true;
  if (scope.level === "STATE") return customer.stateId === scope.stateId;
  return customer.branchId === scope.branchId;
}
