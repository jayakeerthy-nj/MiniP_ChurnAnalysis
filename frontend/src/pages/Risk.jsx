import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { analyticsApi } from "../services/api";
import { useModel } from "../context/ModelContext";
import { PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { CustomerRiskBadge } from "../components/customers/CustomerRiskBadge";
import { Loading } from "../components/ui/Loading";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { useWatchlistPagination } from "../hooks/useWatchlistPagination";
import { WatchlistSearchInput, WatchlistPaginationBar } from "../components/common/WatchlistControls";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters";
import {
  AlertTriangle,
  ArrowRight,
  Layers,
  ShieldAlert,
  Smartphone,
  Users,
  Wallet
} from "lucide-react";

const rateOf = (item) =>
  Number(item.riskRate ?? item.churnRate ?? item.avgChurnRate ?? 0) || 0;

const toneForRate = (rate) => {
  if (rate >= 25) {
    return {
      bar: "bg-red-500",
      text: "text-red-400",
      label: "Critical concentration"
    };
  }
  if (rate >= 15) {
    return {
      bar: "bg-orange-500",
      text: "text-orange-400",
      label: "Elevated concentration"
    };
  }
  if (rate >= 10) {
    return {
      bar: "bg-amber-400",
      text: "text-amber-400",
      label: "Moderate concentration"
    };
  }
  return {
    bar: "bg-emerald-500",
    text: "text-emerald-400",
    label: "Contained concentration"
  };
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "CU";

const SummaryTile = ({ icon: Icon, label, value, detail, valueClassName = "text-foreground" }) => (
  <div className="flex items-start justify-between gap-3 p-4">
    <div className="min-w-0">
      <div className="text-[10px] font-mono uppercase tracking-wider text-muted">{label}</div>
      <div className={`mt-1.5 text-xl font-semibold tracking-tight tabular-nums ${valueClassName}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{detail}</div>
    </div>
    <div className="p-2 rounded-md border border-border bg-surface-subtle text-muted shrink-0">
      <Icon className="w-4 h-4" aria-hidden="true" />
    </div>
  </div>
);

const RiskDimensionCard = ({
  title,
  subtitle,
  icon: Icon,
  items,
  getLabel,
  benchmark,
  scaleMax
}) => (
  <Card
    title={
      <span className="inline-flex items-center gap-2">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.8} aria-hidden="true" />
        {title}
      </span>
    }
    subtitle={subtitle}
  >
    <div className="space-y-3.5">
      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted font-mono">No cohort data available</p>
      ) : (
        items.map((item, idx) => {
          const rate = rateOf(item);
          const tone = toneForRate(rate);
          const width = rate > 0 ? Math.max(2, Math.min(100, (rate / scaleMax) * 100)) : 0;
          const marker = Math.max(0, Math.min(100, (benchmark / scaleMax) * 100));

          return (
            <div key={`${getLabel(item)}-${idx}`}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-xs text-neutral-200">{getLabel(item)}</span>
                  {item.total !== undefined && (
                    <span className="shrink-0 text-[10px] font-mono text-muted">
                      {formatNumber(item.total)} accts
                    </span>
                  )}
                </div>
                <span className={`shrink-0 text-xs font-mono font-bold tabular-nums ${tone.text}`}>
                  {formatPercent(rate)}
                </span>
              </div>
              <div
                className="relative h-1.5 rounded-full bg-surface-subtle"
                title={`${tone.label}: ${formatPercent(rate)} of cohort flagged high or critical`}
              >
                <div
                  className={`h-full rounded-full ${tone.bar}`}
                  style={{ width: `${width}%` }}
                />
                <span
                  className="absolute -top-1 h-3.5 w-px bg-zinc-300/70"
                  style={{ left: `${marker}%` }}
                  aria-hidden="true"
                />
              </div>
            </div>
          );
        })
      )}
    </div>

    <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-[10px] font-mono uppercase tracking-wider text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block h-3 w-px bg-zinc-300/70" aria-hidden="true" />
        Portfolio avg {formatPercent(benchmark)}
      </span>
      <span>Scale 0-{scaleMax}%</span>
    </div>
  </Card>
);

export const Risk = () => {
  const { selectedModelId, isCombinedMode, combinedModels } = useModel();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchRisk();
  }, [selectedModelId, isCombinedMode, combinedModels]);

  const fetchRisk = async () => {
    try {
      setLoading(true);
      setError(null);
      const modelParam = isCombinedMode ? "combined" : selectedModelId;
      const combinedParam = isCombinedMode ? combinedModels.join(",") : undefined;
      const res = await analyticsApi.getRisk({ model: modelParam, combined: combinedParam });
      setData(res.data);
    } catch (err) {
      console.error("Failed to load risk analytics:", err);
      setError("Unable to load portfolio risk matrix.");
    } finally {
      setLoading(false);
    }
  };

  const highRiskWatchlist = data?.highRiskWatchlist || [];
  const {
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    totalPages,
    totalFiltered,
    paginatedItems
  } = useWatchlistPagination(highRiskWatchlist, 10);

  if (loading) {
    return <Loading message="Compiling Institutional Risk Matrix..." fullPage />;
  }

  const {
    riskByAge = [],
    riskByProducts = [],
    riskByDigitalUsage = []
  } = data || {};

  const cohortTotal = riskByAge.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  const cohortHighRisk = riskByAge.reduce((sum, item) => sum + (Number(item.highRisk) || 0), 0);
  const portfolioRiskRate = cohortTotal > 0 ? (cohortHighRisk / cohortTotal) * 100 : 0;

  const watchlistCritical = highRiskWatchlist.filter(
    (customer) => String(customer.predictedRiskLevel || customer.riskLevel || "").toUpperCase() === "CRITICAL"
  ).length;
  const watchlistHigh = highRiskWatchlist.filter(
    (customer) => String(customer.predictedRiskLevel || customer.riskLevel || "").toUpperCase() === "HIGH"
  ).length;
  const watchlistExposure = highRiskWatchlist.reduce(
    (sum, customer) => sum + (Number(customer.currentBalance) || 0),
    0
  );

  const allRates = [...riskByAge, ...riskByProducts, ...riskByDigitalUsage].map(rateOf);
  const scaleMax = Math.max(
    30,
    Math.ceil(Math.max(...allRates, portfolioRiskRate, 1) / 5) * 5
  );
  const portfolioTone = toneForRate(portfolioRiskRate);

  return (
    <div className="space-y-6">
      <PageHeader
        category="EXPOSURE ARCHITECTURE"
        title="Risk Matrix & High-Vulnerability Watchlist"
        subtitle="Multivariate decomposition of customer churn risk across demographics, product density, and digital adoption channels."
      />

      <ErrorBanner error={error} onRetry={fetchRisk} />

      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x divide-y sm:divide-y-0 divide-border">
        <SummaryTile
          icon={ShieldAlert}
          label="High-risk share"
          value={formatPercent(portfolioRiskRate)}
          detail={`${formatNumber(cohortHighRisk)} of ${formatNumber(cohortTotal)} scored accounts`}
          valueClassName={portfolioTone.text}
        />
        <SummaryTile
          icon={AlertTriangle}
          label="Critical watchlist alerts"
          value={formatNumber(watchlistCritical)}
          detail={`${formatNumber(watchlistHigh)} high risk in ${formatNumber(highRiskWatchlist.length)} ranked accounts`}
          valueClassName={watchlistCritical > 0 ? "text-red-400" : "text-foreground"}
        />
        <SummaryTile
          icon={Wallet}
          label="Watchlist deposits"
          value={formatCurrency(watchlistExposure)}
          detail="Balance held by ranked outreach accounts"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <RiskDimensionCard
          title="Risk by Age Cohort"
          subtitle="High and critical share across generation bands"
          icon={Users}
          items={riskByAge}
          getLabel={(item) => item.group || item.cohort || item.ageBand || "Unknown cohort"}
          benchmark={portfolioRiskRate}
          scaleMax={scaleMax}
        />
        <RiskDimensionCard
          title="Risk by Product Density"
          subtitle="Account stickiness versus product holding count"
          icon={Layers}
          items={riskByProducts}
          getLabel={(item) =>
            item.products ||
            (item.productCount !== undefined ? `${item.productCount} Products` : "Products")
          }
          benchmark={portfolioRiskRate}
          scaleMax={scaleMax}
        />
        <RiskDimensionCard
          title="Risk by Digital Usage"
          subtitle="High and critical share across channel activity tiers"
          icon={Smartphone}
          items={riskByDigitalUsage}
          getLabel={(item) => item.tier || item.usageLevel || "Unknown tier"}
          benchmark={portfolioRiskRate}
          scaleMax={scaleMax}
        />
      </div>

      <Card
        title="Active Risk Watchlist"
        subtitle="High and critical accounts ranked by predicted churn probability for relationship manager outreach"
        badge={
          <div className="flex items-center gap-2 flex-wrap">
            <WatchlistSearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search name, ID, or city..."
              className="w-56"
            />
            <Badge variant="neutral" size="xs">
              {formatNumber(totalFiltered)} ranked
            </Badge>
          </div>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="bank-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Name</th>
                <th>City</th>
                <th className="text-right">Current Balance</th>
                <th>Risk Tier</th>
                <th>Grievances</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted font-mono">
                    {searchQuery ? "No watchlist accounts match your search filter" : "No high-risk accounts currently logged"}
                  </td>
                </tr>
              ) : (
                paginatedItems.map((customer) => {
                  const complaints = Number(customer.unresolvedComplaints) || 0;

                  return (
                    <tr key={customer.customerId}>
                      <td className="font-mono font-bold text-neutral-300">
                        {customer.customerId}
                      </td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle font-mono text-[10px] font-semibold text-neutral-300">
                            {getInitials(customer.name)}
                          </span>
                          <span className="font-medium text-white">{customer.name}</span>
                        </div>
                      </td>
                      <td className="font-mono text-muted">{customer.city || "Urban"}</td>
                      <td className="text-right font-mono font-bold tabular-nums text-neutral-100">
                        {formatCurrency(customer.currentBalance)}
                      </td>
                      <td>
                        <CustomerRiskBadge
                          level={customer.predictedRiskLevel}
                          probability={customer.predictedChurnProb}
                        />
                      </td>
                      <td className={`font-mono ${complaints > 0 ? "text-amber-400" : "text-muted"}`}>
                        {complaints} Open
                      </td>
                      <td className="text-right font-mono">
                        <Link
                          to={`/customers/${customer.customerId}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary transition-colors hover:text-white"
                        >
                          <span>INVESTIGATE</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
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

export default Risk;
