import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { organizationApi } from "../services/api";
import { PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/card";
import { Loading } from "../components/ui/Loading";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { formatCurrency, formatNumber } from "../utils/formatters";
import { ArrowUpRight } from "lucide-react";

export const StatesDirectory = () => {
  const [states, setStates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStates = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await organizationApi.getStates();
      setStates(res.data.states || []);
    } catch (err) {
      console.error("Failed to load states:", err);
      setError("Unable to load regional state network.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStates();
  }, []);

  if (loading) {
    return <Loading message="Loading State & Regional Headquarters..." fullPage />;
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <PageHeader
        title="States & Regional Headquarters"
        subtitle="Compare regional churn rates, branch density, and deposit exposure across India."
      />

      <ErrorBanner error={error} onRetry={loadStates} />

      {states.length === 0 && !error ? (
        <Card>
          <div className="py-10 text-center space-y-2">
            <div className="text-sm font-medium text-white">No state records found in database</div>
            <p className="text-xs text-zinc-400 font-mono">
              Run <code className="text-zinc-200">npm --prefix backend run migrate:hierarchy</code> or <code className="text-zinc-200">npm run seed</code> to initialize the 5-state, 100-branch hierarchy.
            </p>
          </div>
        </Card>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {states.map((st) => {
          const m = st.metrics || {};
          return (
            <Card
              key={st.stateId}
              title={st.stateName}
              subtitle={`${st.region} Region • ${st.branchCount} Branches`}
              badge={
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-subtle border border-border text-zinc-200">
                  {st.stateCode}
                </span>
              }
            >
              <div className="space-y-3 font-mono text-xs">
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
                  <div>
                    <div className="text-[10px] text-zinc-500 uppercase">Customers</div>
                    <div className="text-sm font-bold text-white">{formatNumber(m.totalCustomers)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500 uppercase">Churn Rate</div>
                    <div className={`text-sm font-bold ${m.churnRate >= 20 ? "text-red-400" : "text-emerald-400"}`}>
                      {m.churnRate}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500 uppercase">High/Critical</div>
                    <div className="text-sm text-zinc-200">
                      {formatNumber((m.highRiskCount || 0) + (m.criticalRiskCount || 0))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500 uppercase">Revenue at Risk</div>
                    <div className="text-sm text-zinc-200">{formatCurrency(m.revenueAtRisk)}</div>
                  </div>
                </div>

                <Link
                  to={`/states/${st.stateId}`}
                  className="mt-2 flex items-center justify-between px-3 py-2 rounded-lg bg-surface-subtle hover:bg-surface-hover border border-border text-xs text-white transition-colors"
                >
                  <span>Open State Dashboard</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
      )}
    </div>
  );
};

export default StatesDirectory;
