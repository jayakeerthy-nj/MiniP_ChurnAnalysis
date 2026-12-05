import React, { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { analyticsApi } from "../services/api";
import { useModel } from "../context/ModelContext";
import { PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Loading } from "../components/ui/Loading";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { useWatchlistPagination } from "../hooks/useWatchlistPagination";
import { WatchlistSearchInput, WatchlistPaginationBar } from "../components/common/WatchlistControls";
import { HierarchyMetricsGrid } from "../components/hierarchy/HierarchyMetricsGrid";
import { ChurnTrend } from "../components/dashboard/ChurnTrend";
import { RiskOverview } from "../components/dashboard/RiskOverview";
import { CustomerRiskBadge } from "../components/customers/CustomerRiskBadge";
import { formatCurrency, formatNumber } from "../utils/formatters";
import { RefreshCw, Users } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";

const PROB_BAND_COLORS = {
  "0-20%": "#10b981",
  "20-40%": "#06b6d4",
  "40-60%": "#f59e0b",
  "60-80%": "#f97316",
  "80-100%": "#ef4444"
};

export const BranchDashboard = ({ branchIdProp }) => {
  const params = useParams();
  const branchId = branchIdProp || params.branchId;
  const { selectedModelId, isCombinedMode, combinedModels, activeModel } = useModel();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    if (!branchId) return;
    try {
      setLoading(true);
      setError(null);
      const queryParams = {
        model: isCombinedMode ? "combined" : selectedModelId,
        combined: isCombinedMode ? combinedModels.join(",") : undefined
      };
      const res = await analyticsApi.getBranch(branchId, queryParams);
      setData(res.data);
    } catch (err) {
      console.error("Branch analytics load failed:", err);
      setError(err.response?.data?.error || "Unable to load branch analytics.");
    } finally {
      setLoading(false);
    }
  }, [branchId, selectedModelId, isCombinedMode, combinedModels]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const topAtRiskCustomers = data?.topAtRiskCustomers || [];
  const {
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    totalPages,
    totalFiltered,
    paginatedItems
  } = useWatchlistPagination(topAtRiskCustomers, 10);

  if (loading && !data) {
    return <Loading message="Loading Branch Customer Intelligence..." fullPage />;
  }

  const branch = data?.branch || {};
  const state = data?.state || {};
  const kpis = data?.kpis || {};
  const riskDistribution = data?.riskDistribution || [];
  const probabilityDistribution = data?.probabilityDistribution || [];
  const segmentDistribution = data?.segmentDistribution || [];
  const monthlyTrend = data?.monthlyTrend || [];

  const kpiItems = [
    { label: "Total Customers", value: kpis.totalCustomers || 0, sub: branch.branchCode || branchId },
    { label: "Active Customers", value: kpis.activeCustomers || 0, sub: "Retained base", subColor: "text-emerald-400" },
    { label: "Churned Customers", value: kpis.churnedCustomers || 0, sub: "Observed attrition", subColor: "text-red-400" },
    { label: "Branch Churn Rate", value: kpis.churnRate || 0, format: "percent", sub: "Churned / Total", subColor: "text-amber-400" },
    { label: "High-Risk Customers", value: kpis.highRiskCount || 0, sub: `${kpis.criticalRiskCount || 0} critical` },
    { label: "Revenue at Risk", value: kpis.revenueAtRisk || 0, format: "currency", sub: "High + Critical balance", subColor: "text-red-400" },
    { label: "Requiring Attention", value: kpis.customersRequiringAttention || 0, sub: "Immediate outreach" },
    { label: "Retention Success Rate", value: kpis.retentionSuccessRate || 0, format: "percent", sub: "Branch retained", subColor: "text-emerald-400" }
  ];

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title={branch.branchName || branchId}
        subtitle={`${branch.city || ""} • ${state.stateName || ""} • Manager: ${branch.managerName || "Assigned"}`}
        action={
          <div className="flex items-center gap-2">
            <Link to={`/customers?branchId=${branchId}`}>
              <Button variant="secondary" size="sm" icon={Users}>
                Branch Customers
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RiskOverview
          riskDistribution={riskDistribution}
          modelName={activeModel?.shortName || activeModel?.name || "BankShield-Hybrid"}
        />
        <Card title="Churn Probability Distribution" subtitle="Customer count across predicted probability bands">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={probabilityDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#222226" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="range" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} />
                <Tooltip
                  cursor={false}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const count = payload[0]?.value ?? 0;
                    const color = PROB_BAND_COLORS[label] || "#3b82f6";
                    return (
                      <div className="rounded-[10px] bg-popover px-3 py-2 text-[12px] text-white shadow-xl ring-1 ring-border">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                          <p className="font-semibold text-white">{label}</p>
                        </div>
                        <p className="text-neutral-300 tabular-nums">
                          Customers: <span className="font-medium text-white">{formatNumber(count)}</span>
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" name="Customers" radius={[4, 4, 0, 0]}>
                  {probabilityDistribution.map((entry, idx) => (
                    <Cell key={`prob-${idx}`} fill={PROB_BAND_COLORS[entry.range] || "#3b82f6"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <ChurnTrend trendData={monthlyTrend} />

      <Card title="Branch Customer Segmentation" subtitle="Behavioral cluster breakdown within this branch">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
          {segmentDistribution.map((seg) => (
            <div key={seg.clusterId} className="p-3 rounded-lg bg-surface-subtle border border-border space-y-1">
              <div className="text-white font-medium">{seg.clusterName}</div>
              <div className="flex justify-between text-zinc-400">
                <span>{formatNumber(seg.count)} accounts ({seg.percentage}%)</span>
                <span className="text-amber-400">{seg.churnRate}% churn</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Top At-Risk Customers */}
      <Card
        title="Top At-Risk Branch Customers"
        subtitle="Highest predicted churn probability accounts in this branch"
        badge={
          <WatchlistSearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search branch watchlist..."
            className="w-52"
          />
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="bank-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Balance</th>
                <th>Risk Tier</th>
                <th>Transactions/Mo</th>
                <th>Complaints</th>
                <th className="text-right">Profile</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground font-mono">
                    {searchQuery ? "No branch watchlist accounts match your filter" : "No high-risk accounts in this branch"}
                  </td>
                </tr>
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.customerId}>
                    <td>
                      <div className="font-medium text-white">{c.name}</div>
                      <div className="text-[11px] font-mono text-zinc-500">{c.customerId}</div>
                    </td>
                    <td className="font-mono">{formatCurrency(c.currentBalance)}</td>
                    <td>
                      <CustomerRiskBadge level={c.predictedRiskLevel} probability={c.predictedChurnProb} />
                    </td>
                    <td className="font-mono">{c.transactionsPerMonth}</td>
                    <td className="font-mono text-zinc-400">{c.unresolvedComplaints} open</td>
                    <td className="text-right font-mono">
                      <Link to={`/customers/${c.customerId}`} className="text-[11px] text-white hover:underline font-medium">
                        Customer 360 &rarr;
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-border bg-surface-subtle/60 px-4 py-3">
          <WatchlistPaginationBar
            page={page}
            totalPages={totalPages}
            totalFiltered={totalFiltered}
            shownCount={paginatedItems.length}
            onPageChange={setPage}
          />
        </div>
      </Card>
    </div>
  );
};

export default BranchDashboard;
