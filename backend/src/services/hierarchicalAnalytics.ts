import { query } from "../config/db.js";
import { buildOrgWhere, customerFeaturesSelect } from "../db/mappers.js";
import { organizationService } from "./organizationService.js";
import { mlClientService } from "./mlClientService.js";

const RISK_COLORS: Record<string, string> = {
  LOW: "#10b981",
  MEDIUM: "#f59e0b",
  HIGH: "#f97316",
  CRITICAL: "#ef4444"
};

async function computeCoreScopeStats(
  orgFilter: Record<string, string>,
  modelId: string = "bankshield_hybrid",
  combinedModels?: string[]
) {
  const coreParams: any[] = [];
  const coreWhere = buildOrgWhere(orgFilter, "c", coreParams);

  const segParams: any[] = [];
  const segWhere = buildOrgWhere(orgFilter, "c", segParams, ["cf.cluster IS NOT NULL"]);

  const txParams: any[] = [];
  const txWhere = buildOrgWhere(orgFilter, "c", txParams);

  const [coreRes, segBucketsRes, segmentsMetaRes, monthlyTxRes] = await Promise.all([
    query(
      `SELECT
         COUNT(c.customer_id)::int AS "totalCustomers",
         COUNT(*) FILTER (WHERE c.account_status = 'ACTIVE')::int AS "activeCustomers",
         COUNT(*) FILTER (WHERE c.account_status = 'CHURNED')::int AS "churnedCustomers",
         COUNT(*) FILTER (WHERE c.account_status = 'DORMANT')::int AS "dormantCustomers",
         COALESCE(SUM(cf.current_balance), 0) AS "totalBalance",
         COALESCE(AVG(cf.current_balance), 0) AS "avgBalance",
         COALESCE(AVG(cf.engagement_score), 0) AS "avgEngagementScore",
         COALESCE(SUM(cf.unresolved_complaints), 0)::int AS "unresolvedComplaints",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'HIGH')::int AS "highRiskCount",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'CRITICAL')::int AS "criticalRiskCount",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'MEDIUM')::int AS "mediumRiskCount",
         COUNT(*) FILTER (WHERE cf.predicted_risk_level = 'LOW')::int AS "lowRiskCount",
         COALESCE(SUM(cf.current_balance) FILTER (WHERE cf.predicted_risk_level IN ('HIGH', 'CRITICAL')), 0) AS "revenueAtRisk"
       FROM customers c
       LEFT JOIN customer_features cf ON cf.customer_id = c.customer_id
       ${coreWhere}`,
      coreParams
    ),
    query(
      `SELECT
         cf.cluster AS "clusterId",
         COUNT(*)::int AS count,
         COALESCE(SUM(cf.churn), 0)::int AS churned,
         COALESCE(AVG(cf.current_balance), 0) AS "avgBalance",
         COALESCE(AVG(cf.engagement_score), 0) AS "avgEngagement"
       FROM customer_features cf
       JOIN customers c ON c.customer_id = cf.customer_id
       ${segWhere}
       GROUP BY cf.cluster
       ORDER BY cf.cluster ASC`,
      segParams
    ),
    query(`SELECT cluster_id AS "clusterId", label FROM segments`),
    query(
      `SELECT
         EXTRACT(YEAR FROM t.date)::int AS year,
         EXTRACT(MONTH FROM t.date)::int AS month,
         COUNT(*)::int AS "transactionCount",
         COALESCE(SUM(ABS(t.amount)), 0) AS "transactionVolume"
       FROM transactions t
       ${Object.keys(orgFilter).length > 0 ? `JOIN customers c ON c.customer_id = t.customer_id ${txWhere}` : ""}
       GROUP BY 1, 2
       ORDER BY 1, 2`,
      txParams
    )
  ]);

  const row = coreRes.rows[0] || {
    totalCustomers: 0, activeCustomers: 0, churnedCustomers: 0, dormantCustomers: 0,
    totalBalance: 0, avgBalance: 0, avgEngagementScore: 0, unresolvedComplaints: 0,
    highRiskCount: 0, criticalRiskCount: 0, mediumRiskCount: 0, lowRiskCount: 0, revenueAtRisk: 0
  };

  let highRiskCount = row.highRiskCount || 0;
  let criticalRiskCount = row.criticalRiskCount || 0;
  let mediumRiskCount = row.mediumRiskCount || 0;
  let lowRiskCount = row.lowRiskCount || 0;
  let revenueAtRisk = row.revenueAtRisk || 0;

  let livePredictions: { customerId: string; churnProbability: number; riskLevel: string }[] | null = null;
  if (modelId !== "bankshield_hybrid" || (combinedModels && combinedModels.length > 0)) {
    const docParams: any[] = [];
    const docWhere = buildOrgWhere(orgFilter, "cf", docParams);
    const docsRes = await query(
      `SELECT ${customerFeaturesSelect("cf")} FROM customer_features cf ${docWhere} LIMIT 5000`,
      docParams
    );
    const docs = docsRes.rows;
    if (docs.length > 0) {
      const batch = await mlClientService.predictBatch(docs, modelId, combinedModels);
      if (batch) {
        const scale = docs.length < (row.totalCustomers || docs.length) ? (row.totalCustomers / docs.length) : 1;
        highRiskCount = Math.round(batch.summary.highRiskCount * scale);
        criticalRiskCount = Math.round(batch.summary.criticalRiskCount * scale);
        revenueAtRisk = Math.round(batch.summary.revenueAtRisk * scale);
        if (batch.predictions?.length) {
          livePredictions = batch.predictions;
          const liveCounts: Record<string, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
          for (const p of batch.predictions) {
            if (p.riskLevel in liveCounts) liveCounts[p.riskLevel] += 1;
          }
          lowRiskCount = Math.round(liveCounts.LOW * scale);
          mediumRiskCount = Math.round(liveCounts.MEDIUM * scale);
        }
      }
    }
  }

  const totalCustomers = row.totalCustomers || 0;
  const churnedCustomers = row.churnedCustomers || 0;
  const churnRate = totalCustomers > 0 ? Math.round((churnedCustomers / totalCustomers) * 1000) / 10 : 0;
  const retentionSuccessRate = totalCustomers > 0
    ? Math.round(((totalCustomers - churnedCustomers) / totalCustomers) * 1000) / 10
    : 0;

  const countByLevel: Record<string, number> = {
    LOW: lowRiskCount,
    MEDIUM: mediumRiskCount,
    HIGH: highRiskCount,
    CRITICAL: criticalRiskCount
  };
  const riskDistribution = ["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((level) => {
    const count = countByLevel[level] || 0;
    return {
      level,
      count,
      percentage: totalCustomers > 0 ? Math.round((count / totalCustomers) * 1000) / 10 : 0,
      color: RISK_COLORS[level]
    };
  });

  const segMetaMap = new Map<number, any>(segmentsMetaRes.rows.map((s) => [s.clusterId, s]));
  const segmentDistribution = segBucketsRes.rows.map((s) => {
    const meta = segMetaMap.get(s.clusterId);
    return {
      clusterId: s.clusterId,
      clusterName: meta?.label || `Cluster ${s.clusterId}`,
      count: s.count,
      percentage: totalCustomers > 0 ? Math.round((s.count / totalCustomers) * 1000) / 10 : 0,
      churnRate: s.count > 0 ? Math.round((s.churned / s.count) * 1000) / 10 : 0,
      avgBalance: Math.round(s.avgBalance || 0),
      avgEngagement: Math.round((s.avgEngagement || 0) * 10) / 10
    };
  });

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const txByMonth: Record<string, { count: number; volume: number }> = {};
  monthlyTxRes.rows.forEach((m) => {
    const key = `${m.year}-${String(m.month).padStart(2, "0")}`;
    txByMonth[key] = { count: m.transactionCount, volume: Math.round(m.transactionVolume) };
  });

  const seasonalOffsets = [-1.2, -0.7, 0.4, 0.9, 0.7, -0.2, -0.8, -0.4, 0.3, 0.8, 0.5, 0.0];
  const now = new Date();
  const monthlyTrend = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const txData = txByMonth[key] || {
      count: Math.max(10, Math.round(totalCustomers * 0.15)),
      volume: Math.round((row.totalBalance || 0) * 0.01)
    };
    const idx = (11 - i) % 12;
    const monthlyChurnRate = Math.max(0.5, Math.round((churnRate + seasonalOffsets[idx]) * 10) / 10);
    monthlyTrend.push({
      month: monthNames[d.getMonth()],
      activityVolume: txData.count,
      transactionVolume: txData.volume,
      churnRate: monthlyChurnRate,
      criticalRiskCount
    });
  }

  return {
    kpis: {
      totalCustomers,
      activeCustomers: row.activeCustomers || 0,
      churnedCustomers,
      dormantCustomers: row.dormantCustomers || 0,
      churnRate,
      highRiskCount: highRiskCount + criticalRiskCount,
      criticalRiskCount,
      highOnlyCount: highRiskCount,
      totalBalance: Math.round(row.totalBalance || 0),
      avgBalance: Math.round(row.avgBalance || 0),
      revenueAtRisk: Math.round(revenueAtRisk),
      avgEngagementScore: Math.round((row.avgEngagementScore || 0) * 10) / 10,
      unresolvedComplaints: row.unresolvedComplaints || 0,
      retentionSuccessRate
    },
    riskDistribution,
    segmentDistribution,
    monthlyTrend,
    livePredictions: livePredictions ?? undefined
  };
}

export const hierarchicalAnalytics = {
  async getNationalAnalytics(modelId: string = "bankshield_hybrid", combinedModels?: string[]) {
    const [core, states, branches, branchCountRes] = await Promise.all([
      computeCoreScopeStats({}, modelId, combinedModels),
      organizationService.getStates({ level: "NATIONAL", stateId: null, branchId: null }),
      organizationService.getBranches({ level: "NATIONAL", stateId: null, branchId: null }),
      query<{ totalBranches: number }>(`SELECT COUNT(*)::int AS "totalBranches" FROM branches WHERE status = 'ACTIVE'`)
    ]);
    const totalBranches = branchCountRes.rows[0]?.totalBranches || 0;

    const stateComparison = states
      .map((s) => ({
        stateId: s.stateId,
        stateName: s.stateName,
        stateCode: s.stateCode,
        region: s.region,
        branchCount: s.branchCount,
        totalCustomers: s.metrics.totalCustomers,
        activeCustomers: s.metrics.activeCustomers,
        churnedCustomers: s.metrics.churnedCustomers,
        churnRate: s.metrics.churnRate,
        highRiskCount: s.metrics.highRiskCount + s.metrics.criticalRiskCount,
        criticalRiskCount: s.metrics.criticalRiskCount,
        revenueAtRisk: s.metrics.revenueAtRisk,
        retentionSuccessRate: s.metrics.retentionSuccessRate,
        totalBalance: s.metrics.totalBalance
      }))
      .sort((a, b) => b.churnRate - a.churnRate);

    const topChurnBranches = [...branches]
      .sort((a, b) => b.metrics.churnRate - a.metrics.churnRate)
      .slice(0, 10)
      .map((b) => ({
        branchId: b.branchId,
        branchName: b.branchName,
        branchCode: b.branchCode,
        stateId: b.stateId,
        stateName: b.stateName,
        city: b.city,
        managerName: b.managerName,
        totalCustomers: b.metrics.totalCustomers,
        churnedCustomers: b.metrics.churnedCustomers,
        churnRate: b.metrics.churnRate,
        highRiskCount: b.metrics.highRiskCount + b.metrics.criticalRiskCount,
        revenueAtRisk: b.metrics.revenueAtRisk,
        retentionSuccessRate: b.metrics.retentionSuccessRate
      }));

    return {
      level: "NATIONAL",
      scopeLabel: "National Headquarters — India",
      kpis: {
        ...core.kpis,
        totalBranches,
        totalStates: states.length
      },
      riskDistribution: core.riskDistribution,
      segmentDistribution: core.segmentDistribution,
      monthlyTrend: core.monthlyTrend,
      stateComparison,
      revenueAtRiskByState: stateComparison.map((s) => ({
        stateId: s.stateId,
        stateName: s.stateName,
        stateCode: s.stateCode,
        revenueAtRisk: s.revenueAtRisk,
        totalBalance: s.totalBalance,
        churnRate: s.churnRate
      })),
      topChurnBranches
    };
  },

  async getStateAnalytics(stateId: string, modelId: string = "bankshield_hybrid", combinedModels?: string[]) {
    const stateRes = await query(
      `SELECT state_id AS "stateId", state_name AS "stateName", state_code AS "stateCode", region, country, created_at AS "createdAt"
       FROM states WHERE state_id = $1 LIMIT 1`,
      [stateId]
    );
    const state = stateRes.rows[0];
    if (!state) return null;

    const [core, branches] = await Promise.all([
      computeCoreScopeStats({ stateId }, modelId, combinedModels),
      organizationService.getBranches({ level: "STATE", stateId, branchId: null })
    ]);

    const branchComparison = branches
      .map((b) => ({
        branchId: b.branchId,
        branchName: b.branchName,
        branchCode: b.branchCode,
        city: b.city,
        managerName: b.managerName,
        totalCustomers: b.metrics.totalCustomers,
        activeCustomers: b.metrics.activeCustomers,
        churnedCustomers: b.metrics.churnedCustomers,
        churnRate: b.metrics.churnRate,
        highRiskCount: b.metrics.highRiskCount + b.metrics.criticalRiskCount,
        criticalRiskCount: b.metrics.criticalRiskCount,
        revenueAtRisk: b.metrics.revenueAtRisk,
        retentionSuccessRate: b.metrics.retentionSuccessRate,
        totalBalance: b.metrics.totalBalance
      }))
      .sort((a, b) => b.churnRate - a.churnRate);

    return {
      level: "STATE",
      scopeLabel: `${state.stateName} Regional HQ`,
      state,
      kpis: {
        ...core.kpis,
        numberOfBranches: branches.length
      },
      riskDistribution: core.riskDistribution,
      segmentDistribution: core.segmentDistribution,
      monthlyTrend: core.monthlyTrend,
      branchComparison,
      topChurnBranches: branchComparison.slice(0, 5),
      branchRanking: [...branchComparison].sort((a, b) => a.churnRate - b.churnRate),
      revenueAtRiskByBranch: branchComparison.slice(0, 12).map((b) => ({
        branchId: b.branchId,
        branchName: b.branchName,
        branchCode: b.branchCode,
        revenueAtRisk: b.revenueAtRisk,
        churnRate: b.churnRate
      }))
    };
  },

  async getBranchAnalytics(branchId: string, modelId: string = "bankshield_hybrid", combinedModels?: string[]) {
    const branchRes = await query(
      `SELECT branch_id AS "branchId", branch_name AS "branchName", branch_code AS "branchCode", state_id AS "stateId", city, address, manager_name AS "managerName", status, created_at AS "createdAt"
       FROM branches WHERE branch_id = $1 LIMIT 1`,
      [branchId]
    );
    const branch = branchRes.rows[0];
    if (!branch) return null;

    const [stateRes, core, probBucketsRes, topAtRiskRes] = await Promise.all([
      query(
        `SELECT state_id AS "stateId", state_name AS "stateName", state_code AS "stateCode", region, country, created_at AS "createdAt"
         FROM states WHERE state_id = $1 LIMIT 1`,
        [branch.stateId]
      ),
      computeCoreScopeStats({ branchId }, modelId, combinedModels),
      query<{ range: string; count: number }>(
        `SELECT
           CASE
             WHEN predicted_churn_prob < 0.2 THEN '0-20%'
             WHEN predicted_churn_prob < 0.4 THEN '20-40%'
             WHEN predicted_churn_prob < 0.6 THEN '40-60%'
             WHEN predicted_churn_prob < 0.8 THEN '60-80%'
             ELSE '80-100%'
           END AS range,
           COUNT(*)::int AS count
         FROM customer_features
         WHERE branch_id = $1
         GROUP BY 1
         ORDER BY MIN(predicted_churn_prob)`,
        [branchId]
      ),
      query(
        `SELECT
           cf.customer_id AS "customerId",
           c.name,
           c.city,
           c.account_status AS "accountStatus",
           cf.current_balance AS "currentBalance",
           cf.transactions_per_month AS "transactionsPerMonth",
           cf.unresolved_complaints AS "unresolvedComplaints",
           cf.engagement_score AS "engagementScore",
           cf.predicted_churn_prob AS "predictedChurnProb",
           cf.predicted_risk_level AS "predictedRiskLevel",
           cf.cluster
         FROM customer_features cf
         JOIN customers c ON c.customer_id = cf.customer_id
         WHERE cf.branch_id = $1 AND cf.predicted_risk_level IN ('CRITICAL', 'HIGH')
         ORDER BY cf.predicted_churn_prob DESC, cf.current_balance DESC
         LIMIT 15`,
        [branchId]
      )
    ]);

    const probabilityDistribution = core.livePredictions?.length
      ? ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"].map((range, idx) => {
          const lo = idx * 0.2;
          const hi = lo + 0.2;
          const rawCount = core.livePredictions!.filter(
            (p) => p.churnProbability >= lo && (idx === 4 ? p.churnProbability <= 1 : p.churnProbability < hi)
          ).length;
          const scale = core.kpis.totalCustomers > 0 ? core.kpis.totalCustomers / core.livePredictions!.length : 1;
          return { range, count: Math.round(rawCount * scale) };
        })
      : probBucketsRes.rows;

    return {
      level: "BRANCH",
      scopeLabel: branch.branchName,
      branch,
      state: stateRes.rows[0] || null,
      kpis: {
        ...core.kpis,
        customersRequiringAttention: core.kpis.highRiskCount
      },
      riskDistribution: core.riskDistribution,
      probabilityDistribution,
      segmentDistribution: core.segmentDistribution,
      monthlyTrend: core.monthlyTrend,
      topAtRiskCustomers: topAtRiskRes.rows
    };
  }
};
