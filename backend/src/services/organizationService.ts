import { query } from "../config/db.js";
import { buildOrgWhere } from "../db/mappers.js";
import { OrgScope } from "../middleware/auth.js";

export interface OrgMetricsSummary {
  totalCustomers: number;
  activeCustomers: number;
  churnedCustomers: number;
  dormantCustomers: number;
  churnRate: number;
  highRiskCount: number;
  criticalRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalBalance: number;
  revenueAtRisk: number;
  avgEngagementScore: number;
  retentionSuccessRate: number;
}

function computeDerivedRates(raw: any): OrgMetricsSummary {
  const totalCustomers = raw?.totalCustomers || 0;
  const churnedCustomers = raw?.churnedCustomers || 0;
  const activeCustomers = raw?.activeCustomers || 0;
  const dormantCustomers = raw?.dormantCustomers || 0;
  const highRiskCount = raw?.highRiskCount || 0;
  const criticalRiskCount = raw?.criticalRiskCount || 0;
  const mediumRiskCount = raw?.mediumRiskCount || 0;
  const lowRiskCount = raw?.lowRiskCount || 0;
  const totalBalance = Math.round(raw?.totalBalance || 0);
  const revenueAtRisk = Math.round(raw?.revenueAtRisk || 0);
  const avgEngagementScore = Math.round((raw?.avgEngagementScore || 0) * 10) / 10;

  const churnRate = totalCustomers > 0 ? Math.round((churnedCustomers / totalCustomers) * 1000) / 10 : 0;
  const retentionSuccessRate = totalCustomers > 0
    ? Math.round(((totalCustomers - churnedCustomers) / totalCustomers) * 1000) / 10
    : 0;

  return {
    totalCustomers,
    activeCustomers,
    churnedCustomers,
    dormantCustomers,
    churnRate,
    highRiskCount,
    criticalRiskCount,
    mediumRiskCount,
    lowRiskCount,
    totalBalance,
    revenueAtRisk,
    avgEngagementScore,
    retentionSuccessRate
  };
}

export const organizationService = {
  async aggregateByField(groupCol: "state_id" | "branch_id", matchFilter: Record<string, string> = {}) {
    const params: any[] = [];
    const whereSql = buildOrgWhere(matchFilter, "c", params, [`c.${groupCol} IS NOT NULL`]);

    const res = await query(
      `SELECT
         c.${groupCol} AS "groupId",
         COUNT(*)::int AS "totalCustomers",
         COUNT(*) FILTER (WHERE c.account_status = 'ACTIVE')::int AS "activeCustomers",
         COUNT(*) FILTER (WHERE c.account_status = 'CHURNED')::int AS "churnedCustomers",
         COUNT(*) FILTER (WHERE c.account_status = 'DORMANT')::int AS "dormantCustomers",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'HIGH')::int AS "highRiskCount",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'CRITICAL')::int AS "criticalRiskCount",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'MEDIUM')::int AS "mediumRiskCount",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'LOW')::int AS "lowRiskCount",
         COALESCE(SUM(cf.current_balance), 0) AS "totalBalance",
         COALESCE(SUM(cf.current_balance) FILTER (WHERE cf.predicted_risk_level IN ('HIGH', 'CRITICAL')), 0) AS "revenueAtRisk",
         COALESCE(AVG(cf.engagement_score), 0) AS "avgEngagementScore"
       FROM customers c
       LEFT JOIN customer_features cf ON cf.customer_id = c.customer_id
       ${whereSql}
       GROUP BY c.${groupCol}`,
      params
    );

    const resultMap = new Map<string, OrgMetricsSummary>();
    for (const row of res.rows) {
      if (row.groupId) {
        resultMap.set(row.groupId, computeDerivedRates(row));
      }
    }
    return resultMap;
  },

  async getStates(scope: OrgScope) {
    const stateParams: any[] = [];
    const stateWhere = (scope.level === "STATE" || scope.level === "BRANCH") && scope.stateId
      ? (stateParams.push(scope.stateId), `WHERE state_id = $1`)
      : "";

    const branchCountParams: any[] = [];
    const branchCountWhere = scope.level === "BRANCH" && scope.branchId
      ? (branchCountParams.push(scope.branchId), `WHERE branch_id = $1`)
      : scope.level === "STATE" && scope.stateId
      ? (branchCountParams.push(scope.stateId), `WHERE state_id = $1`)
      : "";

    const matchFilter: Record<string, string> = {};
    if (scope.level === "STATE" && scope.stateId) matchFilter.stateId = scope.stateId;
    if (scope.level === "BRANCH" && scope.branchId) matchFilter.branchId = scope.branchId;

    const [statesRes, stateMetricsMap, branchCountsRes] = await Promise.all([
      query(
        `SELECT state_id AS "stateId", state_name AS "stateName", state_code AS "stateCode", region, country, created_at AS "createdAt"
         FROM states ${stateWhere} ORDER BY state_name ASC`,
        stateParams
      ),
      this.aggregateByField("state_id", matchFilter),
      query<{ stateId: string; branchCount: number }>(
        `SELECT state_id AS "stateId", COUNT(*)::int AS "branchCount" FROM branches ${branchCountWhere} GROUP BY state_id`,
        branchCountParams
      )
    ]);

    const branchCountMap = new Map<string, number>(branchCountsRes.rows.map((b) => [b.stateId, b.branchCount]));

    return statesRes.rows.map((s) => ({
      ...s,
      branchCount: branchCountMap.get(s.stateId) || 0,
      metrics: stateMetricsMap.get(s.stateId) || computeDerivedRates({})
    }));
  },

  async getStateDetail(stateId: string) {
    const stateRes = await query(
      `SELECT state_id AS "stateId", state_name AS "stateName", state_code AS "stateCode", region, country, created_at AS "createdAt"
       FROM states WHERE state_id = $1 LIMIT 1`,
      [stateId]
    );
    const state = stateRes.rows[0];
    if (!state) return null;

    const [branchesRes, branchMetricsMap, stateMetricsMap] = await Promise.all([
      query(
        `SELECT branch_id AS "branchId", branch_name AS "branchName", branch_code AS "branchCode", state_id AS "stateId", city, address, manager_name AS "managerName", status, created_at AS "createdAt"
         FROM branches WHERE state_id = $1 ORDER BY branch_code ASC`,
        [stateId]
      ),
      this.aggregateByField("branch_id", { stateId }),
      this.aggregateByField("state_id", { stateId })
    ]);

    const enrichedBranches = branchesRes.rows.map((b) => ({
      ...b,
      metrics: branchMetricsMap.get(b.branchId) || computeDerivedRates({})
    }));

    return {
      state: {
        ...state,
        branchCount: branchesRes.rows.length,
        metrics: stateMetricsMap.get(stateId) || computeDerivedRates({})
      },
      branches: enrichedBranches
    };
  },

  async getBranches(scope: OrgScope, requestedStateId?: string) {
    const branchParams: any[] = [];
    const branchClauses: string[] = [];
    const custFilter: Record<string, string> = {};

    if (scope.level === "BRANCH" && scope.branchId) {
      branchParams.push(scope.branchId);
      branchClauses.push(`b.branch_id = $${branchParams.length}`);
      custFilter.branchId = scope.branchId;
    } else if (scope.level === "STATE" && scope.stateId) {
      branchParams.push(scope.stateId);
      branchClauses.push(`b.state_id = $${branchParams.length}`);
      custFilter.stateId = scope.stateId;
    } else if (requestedStateId && requestedStateId !== "ALL") {
      branchParams.push(requestedStateId);
      branchClauses.push(`b.state_id = $${branchParams.length}`);
      custFilter.stateId = requestedStateId;
    }

    const branchWhere = branchClauses.length > 0 ? `WHERE ${branchClauses.join(" AND ")}` : "";

    const [branchesRes, branchMetricsMap] = await Promise.all([
      query(
        `SELECT
           b.branch_id AS "branchId",
           b.branch_name AS "branchName",
           b.branch_code AS "branchCode",
           b.state_id AS "stateId",
           s.state_name AS "stateName",
           b.city,
           b.address,
           b.manager_name AS "managerName",
           b.status,
           b.created_at AS "createdAt"
         FROM branches b
         JOIN states s ON s.state_id = b.state_id
         ${branchWhere}
         ORDER BY b.state_id ASC, b.branch_code ASC`,
        branchParams
      ),
      this.aggregateByField("branch_id", custFilter)
    ]);

    return branchesRes.rows.map((b) => ({
      ...b,
      metrics: branchMetricsMap.get(b.branchId) || computeDerivedRates({})
    }));
  },

  async getBranchDetail(branchId: string) {
    const branchRes = await query(
      `SELECT branch_id AS "branchId", branch_name AS "branchName", branch_code AS "branchCode", state_id AS "stateId", city, address, manager_name AS "managerName", status, created_at AS "createdAt"
       FROM branches WHERE branch_id = $1 LIMIT 1`,
      [branchId]
    );
    const branch = branchRes.rows[0];
    if (!branch) return null;

    const [stateRes, branchMetricsMap] = await Promise.all([
      query(
        `SELECT state_id AS "stateId", state_name AS "stateName", state_code AS "stateCode", region, country, created_at AS "createdAt"
         FROM states WHERE state_id = $1 LIMIT 1`,
        [branch.stateId]
      ),
      this.aggregateByField("branch_id", { branchId })
    ]);
    const state = stateRes.rows[0] || null;

    return {
      branch: {
        ...branch,
        stateName: state?.stateName || branch.stateId,
        metrics: branchMetricsMap.get(branchId) || computeDerivedRates({})
      },
      state
    };
  },

  async getHierarchyTree(scope: OrgScope) {
    const [states, branches] = await Promise.all([
      this.getStates(scope),
      this.getBranches(scope)
    ]);

    const branchesByState = new Map<string, any[]>();
    for (const b of branches) {
      const list = branchesByState.get(b.stateId) || [];
      list.push(b);
      branchesByState.set(b.stateId, list);
    }

    return {
      scope,
      headquarters: {
        id: "HQ-INDIA",
        name: "National Headquarters",
        country: "India"
      },
      states: states.map((s) => ({
        ...s,
        branches: branchesByState.get(s.stateId) || []
      }))
    };
  }
};
