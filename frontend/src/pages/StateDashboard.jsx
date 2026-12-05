import React, { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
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
import { RefreshCw, Building2 } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";

export const StateDashboard = ({ stateIdProp }) => {
  const params = useParams();
  const stateId = stateIdProp || params.stateId;
  const { selectedModelId, isCombinedMode, combinedModels, activeModel } = useModel();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    if (!stateId) return;
    try {
      setLoading(true);
      setError(null);
      const queryParams = {
        model: isCombinedMode ? "combined" : selectedModelId,
        combined: isCombinedMode ? combinedModels.join(",") : undefined
      };
      const res = await analyticsApi.getState(stateId, queryParams);
      setData(res.data);
    } catch (err) {
      console.error("State analytics load failed:", err);
      setError(err.response?.data?.error || "Unable to load State HQ analytics.");
    } finally {
      setLoading(false);
    }
  }, [stateId, selectedModelId, isCombinedMode, combinedModels]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading && !data) {
    return <Loading message="Loading Regional State Headquarters Intelligence..." fullPage />;
  }

  const state = data?.state || {};
  const kpis = data?.kpis || {};
  const branchComparison = data?.branchComparison || [];
  const topChurnBranches = data?.topChurnBranches || [];
  const riskDistribution = data?.riskDistribution || [];
  const monthlyTrend = data?.monthlyTrend || [];
  const revenueAtRiskByBranch = data?.revenueAtRiskByBranch || [];

  const kpiItems = [
    { label: "Total Customers", value: kpis.totalCustomers || 0, sub: state.stateName || stateId },
    { label: "Active Customers", value: kpis.activeCustomers || 0, sub: "Retained base", subColor: "text-emerald-400" },
    { label: "Churned Customers", value: kpis.churnedCustomers || 0, sub: "Observed attrition", subColor: "text-red-400" },
    { label: "State Churn Rate", value: kpis.churnRate || 0, format: "percent", sub: "Churned / Total", subColor: "text-amber-400" },
    { label: "High-Risk Customers", value: kpis.highRiskCount || 0, sub: `${kpis.criticalRiskCount || 0} critical` },
    { label: "Revenue at Risk", value: kpis.revenueAtRisk || 0, format: "currency", sub: "High + Critical balance", subColor: "text-red-400" },
    { label: "Number of Branches", value: kpis.numberOfBranches || 0, sub: `${state.region || "Regional"} network` },
    { label: "Retention Success Rate", value: kpis.retentionSuccessRate || 0, format: "percent", sub: "Statewide retained", subColor: "text-emerald-400" }
  ];

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title={`${state.stateName || stateId} Regional Headquarters`}
        subtitle="Branch-level churn comparison, deposit risk exposure, and retention performance across your assigned state."
        action={
          <div className="flex items-center gap-2">
            <Link to="/branches">
              <Button variant="secondary" size="sm" icon={Building2}>
                Branch Network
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

      {/* Top 5 Highest-Churn Branches & Revenue at Risk Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Top 5 Highest-Churn Branches" subtitle="Branches requiring priority retention support">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topChurnBranches} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#222226" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="branchCode" stroke="#71717a" fontSize={11} tickLine={false} />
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

        <Card title="Revenue at Risk by Branch" subtitle="High & Critical risk deposits across top exposed branches">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueAtRiskByBranch} margin={{ top: 8, right: 12, left: 10, bottom: 0 }}>
                <CartesianGrid stroke="#222226" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="branchCode" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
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

      <ChurnTrend trendData={monthlyTrend} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RiskOverview
          riskDistribution={riskDistribution}
          modelName={activeModel?.shortName || activeModel?.name || "BankShield-Hybrid"}
        />
        <Card title="Branch Retention Performance" subtitle="Top-performing branches by customer retention rate">
          <div className="space-y-2.5 font-mono text-xs">
            {[...branchComparison]
              .sort((a, b) => b.retentionSuccessRate - a.retentionSuccessRate)
              .slice(0, 6)
              .map((b) => (
                <div key={b.branchId} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                  <div>
                    <Link to={`/branches/${b.branchId}`} className="text-white hover:underline font-medium">
                      {b.branchName}
                    </Link>
                    <div className="text-[10px] text-zinc-500">{b.city} &bull; {b.branchCode}</div>
                  </div>
                  <span className="text-emerald-400 font-bold">{b.retentionSuccessRate}% retained</span>
                </div>
              ))}
          </div>
        </Card>
      </div>

      {/* Full Branch Performance Ranking Table */}
      <Card
        title="Branch Performance Ranking"
        subtitle={`All ${branchComparison.length} branches in ${state.stateName || stateId} ordered by churn rate`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="bank-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>City</th>
                <th>Manager</th>
                <th>Customers</th>
                <th>Churn Rate</th>
                <th>High-Risk</th>
                <th>Revenue at Risk</th>
                <th className="text-right">Drill-Down</th>
              </tr>
            </thead>
            <tbody>
              {branchComparison.map((b) => (
                <tr key={b.branchId}>
                  <td>
                    <div className="font-medium text-white">{b.branchName}</div>
                    <div className="text-[11px] font-mono text-zinc-500">{b.branchId}</div>
                  </td>
                  <td className="text-zinc-300">{b.city}</td>
                  <td className="text-zinc-400">{b.managerName}</td>
                  <td className="font-mono">{formatNumber(b.totalCustomers)}</td>
                  <td className={`font-mono font-bold ${b.churnRate >= 20 ? "text-red-400" : "text-emerald-400"}`}>
                    {b.churnRate}%
                  </td>
                  <td className="font-mono">{formatNumber(b.highRiskCount)}</td>
                  <td className="font-mono">{formatCurrency(b.revenueAtRisk)}</td>
                  <td className="text-right font-mono">
                    <Link to={`/branches/${b.branchId}`} className="text-[11px] text-white hover:underline font-medium">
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

export default StateDashboard;
