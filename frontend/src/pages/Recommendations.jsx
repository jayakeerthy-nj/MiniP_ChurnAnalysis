import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { recommendationApi, analyticsApi } from "../services/api";
import { PageHeader } from "../components/layout/PageHeader";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { CustomerRiskBadge } from "../components/customers/CustomerRiskBadge";
import { Loading } from "../components/ui/Loading";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { formatCurrency, formatNumber } from "../utils/formatters";
import {
  AlertTriangle,
  ArrowRight,
  Landmark,
  Layers,
  LifeBuoy,
  ShieldAlert,
  Smartphone,
  Sparkles
} from "lucide-react";

const STRATEGY_ICONS = {
  "Customer Service": LifeBuoy,
  "Wealth & Deposits": Landmark,
  "Digital Transformation": Smartphone,
  "Product Growth": Layers
};

const priorityStyle = (priority) => {
  switch (String(priority || "").toUpperCase()) {
    case "CRITICAL":
      return { badge: "critical", accent: "border-l-red-500" };
    case "HIGH":
      return {
        badge: "warning",
        badgeClassName: "border-orange-500/40 bg-orange-950/60 text-orange-300",
        accent: "border-l-orange-500"
      };
    case "MEDIUM":
      return { badge: "warning", accent: "border-l-amber-400" };
    default:
      return { badge: "safe", accent: "border-l-emerald-500" };
  }
};

const customerDetail = (strategy, customer) => {
  switch (strategy.category) {
    case "Customer Service":
      return `${Number(customer.unresolvedComplaints) || 0} open complaints`;
    case "Wealth & Deposits":
      return `${formatCurrency(customer.currentBalance || 0)} balance`;
    case "Digital Transformation":
      return `${Number(customer.digitalUsagePercentage) || 0}% digital adoption`;
    case "Product Growth":
      return `${Number(customer.numberOfProducts) || 0} products held`;
    default:
      return formatCurrency(customer.currentBalance || 0);
  }
};

const StrategyCard = ({ strategy }) => {
  const priority = String(strategy.priority || "NORMAL").toUpperCase();
  const tone = priorityStyle(priority);
  const Icon = STRATEGY_ICONS[strategy.category] || ShieldAlert;
  const samples = strategy.sampleCustomers || [];
  const targetCount = Number(strategy.targetCount ?? samples.length);
  const signals = Array.isArray(strategy.signals) ? strategy.signals : [];

  return (
    <Card
      className={`border-l-2 ${tone.accent}`}
      title={
        <span className="inline-flex items-center gap-2">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.8} aria-hidden="true" />
          {strategy.title}
        </span>
      }
      subtitle={strategy.category || "Retention intervention"}
      badge={
        <Badge variant={tone.badge} size="xs" indicator className={tone.badgeClassName}>
          {priority}
        </Badge>
      }
      action={
        <span className="whitespace-nowrap text-[10px] font-mono text-muted">
          {formatNumber(targetCount)} cohort samples
        </span>
      }
    >
      <div className="space-y-4">
        {strategy.rationale && (
          <p className="text-xs leading-relaxed text-neutral-300">{strategy.rationale}</p>
        )}

        {signals.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {signals.map((signal) => (
              <Badge key={signal} variant="secondary" size="xs">
                {signal}
              </Badge>
            ))}
          </div>
        )}

        <div className={`border-l-2 ${tone.accent} pl-3`}>
          <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
            Prescribed action
          </div>
          <p className="mt-1 text-xs leading-relaxed text-neutral-200">
            {strategy.action || "No action defined"}
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-muted">
            <span>Sample accounts</span>
            <span>
              Showing {samples.length} of {formatNumber(targetCount)}
            </span>
          </div>

          <div className="divide-y divide-border/40">
            {samples.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-muted font-mono">
                No sampled customers for this intervention
              </p>
            ) : (
              samples.map((customer, idx) => (
                <Link
                  key={`${customer.customerId || "customer"}-${idx}`}
                  to={`/customers/${customer.customerId}`}
                  className="group flex items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="truncate text-xs font-medium text-neutral-100">
                        {customer.name || customer.customerName || customer.customerId}
                      </span>
                      <span className="shrink-0 text-[10px] font-mono text-muted">
                        {customer.customerId}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] font-mono text-muted">
                      {customerDetail(strategy, customer)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <CustomerRiskBadge
                      level={customer.predictedRiskLevel || customer.riskLevel}
                      probability={customer.predictedChurnProb ?? customer.churnProbability}
                      size="xs"
                    />
                    <ArrowRight
                      className="h-3 w-3 text-muted transition-colors group-hover:text-white"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};

export const Recommendations = () => {
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [executiveBrief, setExecutiveBrief] = useState(null);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const fetchRecommendations = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await recommendationApi.getRecommendations();
      const raw = res.data.recommendations || [];

      const normalized = raw
        .map((item, index) => {
          const samples = Array.isArray(item.sampleCustomers) ? item.sampleCustomers : [];
          const fallbackSamples = item.customerId
            ? [
                {
                  customerId: item.customerId,
                  name: item.customerName || item.name,
                  predictedRiskLevel: item.riskLevel || item.predictedRiskLevel,
                  predictedChurnProb: item.churnProbability ?? item.predictedChurnProb
                }
              ]
            : [];

          return {
            ...item,
            id: item.id || `REC-${index + 1}`,
            title: item.title || item.recommendedAction || "Customer intervention",
            sampleCustomers: samples.length > 0 ? samples : fallbackSamples
          };
        })
        .filter((item) => item.title);

      setStrategies(normalized);
    } catch (err) {
      console.error("Failed to load recommendations:", err);
      setError("Unable to load retention recommendations.");
    } finally {
      setLoading(false);
    }
  };

  const generateExecutiveBrief = async () => {
    try {
      setGeneratingBrief(true);
      const res = await analyticsApi.getExecutiveBrief();
      setExecutiveBrief(res.data.brief || res.data.executiveBrief);
    } catch (e) {
      console.error("Brief generation error:", e);
      setExecutiveBrief(
        "Executive intelligence brief synthesis is temporarily offline. Operational recommendation queues remain active."
      );
    } finally {
      setGeneratingBrief(false);
    }
  };

  if (loading) {
    return <Loading message="Formulating Retention Recommendations..." fullPage />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        category="PRESCRIPTIVE ACTION ENGINE"
        title="Customer Retention & Intervention Strategy"
        subtitle="Automated intervention blueprints matching high-vulnerability customer profiles with tailored relationship manager workflows and service recovery protocols."
        action={
          <Button
            variant="primary"
            size="md"
            onClick={generateExecutiveBrief}
            loading={generatingBrief}
            icon={Sparkles}
          >
            Generate AI Brief
          </Button>
        }
      />

      <ErrorBanner error={error} onRetry={fetchRecommendations} />

      {executiveBrief && (
        <div className="animate-fade-in overflow-hidden rounded-xl border border-primary/30 bg-primary/5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/20 px-5 py-3">
            <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Executive intelligence brief</span>
            </div>
            <span className="text-[10px] font-mono text-muted">Gemini synthesis</span>
          </div>
          <div className="p-5">
            <div className="whitespace-pre-line text-xs leading-relaxed text-neutral-200">
              {executiveBrief}
            </div>
            <div className="mt-3 flex items-start gap-2 border-t border-primary/20 pt-3 text-[10px] leading-relaxed text-muted">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
              <span>
                Model note: This brief is generated by an LLM (Gemini) interpreting portfolio
                statistics. Retention suggestions are heuristic, not validated causal predictions of
                intervention effectiveness.
              </span>
            </div>
          </div>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Prioritized intervention playbooks
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Prescriptive plans ordered by risk severity and revenue impact
            </p>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted">
            {formatNumber(strategies.length)} playbooks
          </span>
        </div>

        {strategies.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-xs font-mono text-muted">
              No open retention recommendations at this time
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {strategies.map((strategy) => (
              <StrategyCard key={strategy.id} strategy={strategy} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Recommendations;
