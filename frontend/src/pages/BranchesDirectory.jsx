import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { organizationApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/card";
import { Loading } from "../components/ui/Loading";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { formatCurrency, formatNumber } from "../utils/formatters";
import { Search } from "lucide-react";

export const BranchesDirectory = () => {
  const { hierarchyLevel } = useAuth();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("ALL");

  const loadBranches = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await organizationApi.getBranches();
      setBranches(res.data.branches || []);
    } catch (err) {
      console.error("Failed to load branches:", err);
      setError("Unable to load branch network.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const stateOptions = useMemo(() => {
    const map = new Map();
    branches.forEach((b) => {
      if (b.stateId && !map.has(b.stateId)) {
        map.set(b.stateId, b.stateName || b.stateId);
      }
    });
    return Array.from(map.entries());
  }, [branches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (stateFilter !== "ALL" && b.stateId !== stateFilter) return false;
      if (!q) return true;
      return (
        b.branchName.toLowerCase().includes(q) ||
        b.branchId.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        (b.managerName || "").toLowerCase().includes(q)
      );
    });
  }, [branches, search, stateFilter]);

  if (loading) {
    return <Loading message="Loading Branch Network..." fullPage />;
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="Branch Network"
        subtitle={`Inspecting ${filtered.length} active branches across your authorized organizational scope.`}
      />

      <ErrorBanner error={error} onRetry={loadBranches} />

      <div className="bg-surface border border-border rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search branches by name, ID, city, or manager"
            placeholder="Search branch name, ID, city, or manager..."
            className="w-full bg-surface-subtle border border-border rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-mono"
          />
        </div>
        {hierarchyLevel === "NATIONAL" && (
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filter branches by state"
            className="bg-surface-subtle border border-border rounded-lg px-3 py-2 text-xs text-white font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All States</option>
            {stateOptions.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        )}
      </div>

      <Card bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="bank-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>State</th>
                <th>City</th>
                <th>Manager</th>
                <th>Customers</th>
                <th>Churn Rate</th>
                <th>Revenue at Risk</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-zinc-400 font-mono text-xs">
                    {branches.length === 0
                      ? "No branches found. Run migrate:hierarchy or seed to initialize the 100-branch network."
                      : "No branches match your current search or state filter."}
                  </td>
                </tr>
              ) : (
              filtered.map((b) => {
                const m = b.metrics || {};
                return (
                  <tr key={b.branchId}>
                    <td>
                      <div className="font-medium text-white">{b.branchName}</div>
                      <div className="text-[11px] font-mono text-zinc-400">{b.branchId} &bull; {b.branchCode}</div>
                    </td>
                    <td className="text-zinc-300">{b.stateName}</td>
                    <td className="text-zinc-400">{b.city}</td>
                    <td className="text-zinc-400">{b.managerName}</td>
                    <td className="font-mono">{formatNumber(m.totalCustomers)}</td>
                    <td className={`font-mono font-bold ${m.churnRate >= 20 ? "text-red-400" : "text-emerald-400"}`}>
                      {m.churnRate}%
                    </td>
                    <td className="font-mono">{formatCurrency(m.revenueAtRisk)}</td>
                    <td className="text-right font-mono">
                      <Link to={`/branches/${b.branchId}`} className="text-[11px] text-white hover:underline font-medium">
                        Open Branch &rarr;
                      </Link>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default BranchesDirectory;
