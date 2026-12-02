import { State } from "../models/State.js";
import { Branch } from "../models/Branch.js";
import { Customer } from "../models/Customer.js";
import { CustomerFeatures } from "../models/CustomerFeatures.js";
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

  // Churn Rate = (Total Churned Customers / Total Customers) * 100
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
  async aggregateByField(groupField: "$stateId" | "$branchId", matchFilter: Record<string, any> = {}) {
    const [custAgg, featAgg] = await Promise.all([
      Customer.aggregate([
        ...(Object.keys(matchFilter).length ? [{ $match: matchFilter }] : []),
        {
          $group: {
            _id: groupField,
            totalCustomers: { $sum: 1 },
            activeCustomers: { $sum: { $cond: [{ $eq: ["$accountStatus", "ACTIVE"] }, 1, 0] } },
            churnedCustomers: { $sum: { $cond: [{ $eq: ["$accountStatus", "CHURNED"] }, 1, 0] } },
            dormantCustomers: { $sum: { $cond: [{ $eq: ["$accountStatus", "DORMANT"] }, 1, 0] } }
          }
        }
      ]),
      CustomerFeatures.aggregate([
        ...(Object.keys(matchFilter).length ? [{ $match: matchFilter }] : []),
        {
          $group: {
            _id: groupField,
            highRiskCount: { $sum: { $cond: [{ $eq: ["$predictedRiskLevel", "HIGH"] }, 1, 0] } },
            criticalRiskCount: { $sum: { $cond: [{ $eq: ["$predictedRiskLevel", "CRITICAL"] }, 1, 0] } },
            mediumRiskCount: { $sum: { $cond: [{ $eq: ["$predictedRiskLevel", "MEDIUM"] }, 1, 0] } },
            lowRiskCount: { $sum: { $cond: [{ $eq: ["$predictedRiskLevel", "LOW"] }, 1, 0] } },
            totalBalance: { $sum: "$currentBalance" },
            revenueAtRisk: {
              $sum: {
                $cond: [
                  { $in: ["$predictedRiskLevel", ["HIGH", "CRITICAL"]] },
                  "$currentBalance",
                  0
                ]
              }
            },
            avgEngagementScore: { $avg: "$engagementScore" }
          }
        }
      ])
    ]);

    const featMap = new Map<string, any>(featAgg.map((f) => [f._id, f]));
    const resultMap = new Map<string, OrgMetricsSummary>();

    for (const c of custAgg) {
      if (!c._id) continue;
      const f = featMap.get(c._id) || {};
      resultMap.set(c._id, computeDerivedRates({ ...c, ...f }));
    }
    return resultMap;
  },

  async getStates(scope: OrgScope) {
    const stateQuery: Record<string, any> = {};
    if (scope.level === "STATE" && scope.stateId) {
      stateQuery.stateId = scope.stateId;
    } else if (scope.level === "BRANCH" && scope.stateId) {
      stateQuery.stateId = scope.stateId;
    }

    const states = await State.find(stateQuery).sort({ stateName: 1 }).lean();
    const matchFilter: Record<string, any> = {};
    if (scope.level === "STATE" && scope.stateId) matchFilter.stateId = scope.stateId;
    if (scope.level === "BRANCH" && scope.branchId) matchFilter.branchId = scope.branchId;

    const [stateMetricsMap, branchCounts] = await Promise.all([
      this.aggregateByField("$stateId", matchFilter),
      Branch.aggregate([
        ...(scope.level === "BRANCH" && scope.branchId
          ? [{ $match: { branchId: scope.branchId } }]
          : scope.level === "STATE" && scope.stateId
          ? [{ $match: { stateId: scope.stateId } }]
          : []),
        { $group: { _id: "$stateId", branchCount: { $sum: 1 } } }
      ])
    ]);

    const branchCountMap = new Map<string, number>(branchCounts.map((b) => [b._id, b.branchCount]));

    return states.map((s) => ({
      ...s,
      branchCount: branchCountMap.get(s.stateId) || 0,
      metrics: stateMetricsMap.get(s.stateId) || computeDerivedRates({})
    }));
  },

  async getStateDetail(stateId: string) {
    const state = await State.findOne({ stateId }).lean();
    if (!state) return null;

    const [branches, branchMetricsMap, stateMetricsMap] = await Promise.all([
      Branch.find({ stateId }).sort({ branchCode: 1 }).lean(),
      this.aggregateByField("$branchId", { stateId }),
      this.aggregateByField("$stateId", { stateId })
    ]);

    const enrichedBranches = branches.map((b) => ({
      ...b,
      metrics: branchMetricsMap.get(b.branchId) || computeDerivedRates({})
    }));

    return {
      state: {
        ...state,
        branchCount: branches.length,
        metrics: stateMetricsMap.get(stateId) || computeDerivedRates({})
      },
      branches: enrichedBranches
    };
  },

  async getBranches(scope: OrgScope, requestedStateId?: string) {
    const branchQuery: Record<string, any> = {};
    const custFilter: Record<string, any> = {};

    if (scope.level === "BRANCH" && scope.branchId) {
      branchQuery.branchId = scope.branchId;
      custFilter.branchId = scope.branchId;
    } else if (scope.level === "STATE" && scope.stateId) {
      branchQuery.stateId = scope.stateId;
      custFilter.stateId = scope.stateId;
    } else if (requestedStateId && requestedStateId !== "ALL") {
      branchQuery.stateId = requestedStateId;
      custFilter.stateId = requestedStateId;
    }

    const [branches, states, branchMetricsMap] = await Promise.all([
      Branch.find(branchQuery).sort({ stateId: 1, branchCode: 1 }).lean(),
      State.find().lean(),
      this.aggregateByField("$branchId", custFilter)
    ]);

    const stateNameMap = new Map(states.map((s) => [s.stateId, s.stateName]));

    return branches.map((b) => ({
      ...b,
      stateName: stateNameMap.get(b.stateId) || b.stateId,
      metrics: branchMetricsMap.get(b.branchId) || computeDerivedRates({})
    }));
  },

  async getBranchDetail(branchId: string) {
    const branch = await Branch.findOne({ branchId }).lean();
    if (!branch) return null;

    const [state, branchMetricsMap] = await Promise.all([
      State.findOne({ stateId: branch.stateId }).lean(),
      this.aggregateByField("$branchId", { branchId })
    ]);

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
