import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { analyticsApi } from "../services/api";
import { useModel } from "../context/ModelContext";
import { PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Loading } from "../components/ui/Loading";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { HierarchyMetricsGrid } from "../components/hierarchy/HierarchyMetricsGrid";
import { ChurnTrend } from "../components/dashboard/ChurnTrend";
import { RiskOverview } from "../components/dashboard/RiskOverview";
import { formatCurrency, formatNumber } from "../utils/formatters";
import { RefreshCw, ArrowUpRight, MapPin } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";

const heatBg = (churnRate) => {
  if (churnRate >= 21) return "border-red-500/40 bg-red-950/20 hover:bg-red-950/35";
  if (churnRate >= 18) return "border-amber-500/40 bg-amber-950/15 hover:bg-amber-950/30";
  return "border-emerald-500/30 bg-emerald-950/15 hover:bg-emerald-950/25";
};

const SEGMENT_BAR_COLORS = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-purple-500",
  "bg-rose-500"
];

export const NationalDashboard = () => {
  const { selectedModelId, isCombinedMode, combinedModels, activeModel } = useModel();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        model: isCombinedMode ? "combined" : selectedModelId,
        combined: isCombinedMode ? combinedModels.join(",") : undefined
      };
      const res = await analyticsApi.getNational(params);
      setData(res.data);
    } catch (err) {
      console.error("National analytics load failed:", err);
      setError("Unable to load National HQ analytics. Ensure backend and PostgreSQL are running.");
    } finally {
      setLoading(false);
    }
  }, [selectedModelId, isCombinedMode, combinedModels]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading && !data) {
    return <Loading message="Aggregating National Headquarters Intelligence..." fullPage />;
  }

  const kpis = data?.kpis || {};
  const stateComparison = data?.stateComparison || [];
  const topChurnBranches = data?.topChurnBranches || [];
  const riskDistribution = data?.riskDistribution || [];
  const monthlyTrend = data?.monthlyTrend || [];
  const segmentDistribution = data?.segmentDistribution || [];

  const kpiItems = [
    { label: "Total Customers", value: kpis.totalCustomers || 0, sub: `${kpis.totalStates || 5} states` },
    { label: "Active Customers", value: kpis.activeCustomers || 0, sub: "Retained base", subColor: "text-emerald-400" },
    { label: "Churned Customers", value: kpis.churnedCustomers || 0, sub: "Observed attrition", subColor: "text-red-400" },
    { label: "National Churn Rate", value: kpis.churnRate || 0, format: "percent", sub: "Churned / Total", subColor: "text-amber-400" },
    { label: "High-Risk Customers", value: kpis.highRiskCount || 0, sub: `${kpis.criticalRiskCount || 0} critical` },
    { label: "Revenue at Risk", value: kpis.revenueAtRisk || 0, format: "currency", sub: "High + Critical balance", subColor: "text-red-400" },
    { label: "Retention Success Rate", value: kpis.retentionSuccessRate || 0, format: "percent", sub: "Portfolio retained", subColor: "text-emerald-400" },
    { label: "Total Branches", value: kpis.totalBranches || 0, sub: "Active across India" }
  ];

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="National Headquarters Overview"
        subtitle="Organization-wide banking risk, customer attrition, and state-level drill-down across India."
        action={
          <div className="flex items-center gap-2">
            <Link to="/states">
              <Button variant="secondary" size="sm" icon={MapPin}>
                All States
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={fetchData} loading={loading} icon={RefreshCw}>
              Sync
            </Button>
          </div>
        }
      />

      <ErrorBanner error={error} onRetry={fetchData} />

      <HierarchyMetricsGrid items={kpiItems} />

      {/* India State-Wise Churn Heatmap / Interactive Tiles */}
      <Card
        title="India State-Wise Churn Heatmap"
        subtitle="Select any state to inspect regional branch performance and risk cohorts"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {stateComparison.map((st) => (
            <Link
              key={st.stateId}
              to={`/states/${st.stateId}`}
              className={`rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${heatBg(st.churnRate)}`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-mono text-zinc-400">{st.stateCode} &bull; {st.region}</div>
                  <div className="text-sm font-semibold text-white mt-0.5">{st.stateName}</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-400" />
              </div>

              <div className="space-y-1 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Churn Rate</span>
                  <span className="font-bold text-white">{st.churnRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Customers</span>
                  <span className="text-zinc-200">{formatNumber(st.totalCustomers)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Rev. at Risk</span>
                  <span className="text-zinc-200">{formatCurrency(st.revenueAtRisk)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Card>

      {/* State Churn Comparison & Revenue at Risk Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="State-Wise Churn Rate Comparison" subtitle="Observed churn percentage by state">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateComparison} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#222226" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stateName" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} unit="%" />
                <Tooltip
                  cursor={false}
                  contentStyle={{ backgroundColor: "#121216", border: "1px solid #222226", borderRadius: 8, fontSize: 12, color: "#ffffff" }}
                  labelStyle={{ color: "#ffffff", fontWeight: 600 }}
                  itemStyle={{ color: "#e4e4e7" }}
                />
                <Bar dataKey="churnRate" name="Churn Rate (%)" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Revenue at Risk by State" subtitle="Deposits held by High and Critical risk customers (INR)">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stateComparison} margin={{ top: 8, right: 12, left: 10, bottom: 0 }}>
                <CartesianGrid stroke="#222226" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="stateName" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${(v / 10000000).toFixed(1)}Cr`} />
                <Tooltip
                  cursor={false}
                  formatter={(val) => formatCurrency(val)}
                  contentStyle={{ backgroundColor: "#121216", border: "1px solid #222226", borderRadius: 8, fontSize: 12, color: "#ffffff" }}
                  labelStyle={{ color: "#ffffff", fontWeight: 600 }}
                  itemStyle={{ color: "#e4e4e7" }}
                />
                <Bar dataKey="revenueAtRisk" name="Revenue at Risk" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Monthly Trend + Risk Distribution + Segments */}
      <ChurnTrend trendData={monthlyTrend} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RiskOverview
          riskDistribution={riskDistribution}
          modelName={activeModel?.shortName || activeModel?.name || "BankShield-Hybrid"}
        />
        <Card title="National Customer Segments" subtitle="Distribution across K-Means behavioral cohorts">
          <div className="space-y-3 font-mono text-xs">
            {segmentDistribution.map((seg, idx) => (
              <div key={seg.clusterId} className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-200">{seg.clusterName}</span>
                  <span className="text-zinc-400">
                    {formatNumber(seg.count)} ({seg.percentage}%) &bull; {seg.churnRate}% churn
                  </span>
                </div>
                <div className="h-1.5 bg-[#09090b] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${SEGMENT_BAR_COLORS[idx % SEGMENT_BAR_COLORS.length]}`}
                    style={{ width: `${Math.min(100, seg.percentage * 2)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Top 10 Highest-Churn Branches */}
      <Card
        title="Top 10 Highest-Churn Branches"
        subtitle="Branches requiring immediate regional intervention"
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="bank-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>State</th>
                <th>City</th>
                <th>Customers</th>
                <th>Churn Rate</th>
                <th>High-Risk</th>
                <th>Revenue at Risk</th>
                <th className="text-right">Drill-Down</th>
              </tr>
            </thead>
            <tbody>
              {topChurnBranches.map((b) => (
                <tr key={b.branchId}>
                  <td>
                    <div className="font-medium text-white">{b.branchName}</div>
                    <div className="text-[11px] font-mono text-zinc-500">{b.branchId}</div>
                  </td>
                  <td className="text-zinc-300">{b.stateName}</td>
                  <td className="text-zinc-400">{b.city}</td>
                  <td className="font-mono">{formatNumber(b.totalCustomers)}</td>
                  <td className="font-mono font-bold text-red-400">{b.churnRate}%</td>
                  <td className="font-mono">{formatNumber(b.highRiskCount)}</td>
                  <td className="font-mono">{formatCurrency(b.revenueAtRisk)}</td>
                  <td className="text-right font-mono">
                    <Link
                      to={`/branches/${b.branchId}`}
                      className="text-[11px] text-white hover:underline font-medium"
                    >
                      Open Branch &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default NationalDashboard;
