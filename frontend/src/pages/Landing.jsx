import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { CmdLogo } from "../components/common/CmdLogo";
import { useAuth } from "../context/AuthContext";
import RadialOrbitalTimeline from "../components/ui/radial-orbital-timeline";
import {
  ScrollProgressBar,
  ScrollReveal,
  Perspective3DShowcase,
  FloatingScrollNav
} from "../components/motion/ScrollPrimitives";
import {
  ShieldAlert,
  Activity,
  Cpu,
  Sliders,
  Sparkles,
  PieChart,
  ArrowRight,
  BarChart3
} from "lucide-react";

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1];

export const Landing = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const scrollTo = (id) => {
    if (!id) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const floatingNavItems = [
    { label: "Overview", sectionId: "overview", onClick: () => scrollTo("overview") },
    { label: "Terminal", sectionId: "terminal", onClick: () => scrollTo("terminal") },
    { label: "Pipeline", sectionId: "pipeline", onClick: () => scrollTo("pipeline") },
    { label: "Capabilities", sectionId: "capabilities", onClick: () => scrollTo("capabilities") }
  ];

  const bankingPipelineTimelineData = [
    {
      id: 1,
      title: "Real-time Telemetry",
      date: "Stage 1",
      content:
        "Ingest transaction velocity, balance trajectories, and service ticket frequencies through FastAPI pipelines.",
      category: "Ingestion",
      icon: Cpu,
      relatedIds: [2],
      status: "completed",
      energy: 98
    },
    {
      id: 2,
      title: "Stacking Calibration",
      date: "Stage 2",
      content:
        "XGBoost, CatBoost, and LightGBM base learners calibrated via Platt scaling for true churn probabilities.",
      category: "Classification",
      icon: ShieldAlert,
      relatedIds: [1, 3],
      status: "completed",
      energy: 94
    },
    {
      id: 3,
      title: "K-Means Clustering",
      date: "Stage 3",
      content:
        "Unsupervised clustering groups accounts into structural behavioral profiles across balance and channel usage.",
      category: "Segmentation",
      icon: PieChart,
      relatedIds: [2, 4],
      status: "in-progress",
      energy: 88
    },
    {
      id: 4,
      title: "SHAP Explainability",
      date: "Stage 4",
      content:
        "Decomposes risk drivers into auditable feature contributions such as tenure drops and digital inactivity.",
      category: "Explainability",
      icon: Activity,
      relatedIds: [3, 5],
      status: "in-progress",
      energy: 82
    },
    {
      id: 5,
      title: "Counterfactuals",
      date: "Stage 5",
      content:
        "Interactive what-if simulations evaluate parameter shifts required to move accounts into safe retention tiers.",
      category: "Simulation",
      icon: Sliders,
      relatedIds: [4, 6],
      status: "completed",
      energy: 90
    },
    {
      id: 6,
      title: "Executive Briefs",
      date: "Stage 6",
      content:
        "Structured retention playbooks, grievance recovery priorities, and relationship manager action queues.",
      category: "Synthesis",
      icon: Sparkles,
      relatedIds: [5],
      status: "in-progress",
      energy: 75
    }
  ];

  const capabilities = [
    {
      icon: ShieldAlert,
      title: "Calibrated risk scoring",
      description:
        "Stacking ensemble (XGBoost, CatBoost, LightGBM) calibrated with Platt scaling so probabilities map directly to observed attrition rates."
    },
    {
      icon: Activity,
      title: "SHAP driver attribution",
      description:
        "Every account score decomposes into positive risk drivers and protective factors for transparent credit and operations review."
    },
    {
      icon: PieChart,
      title: "Behavioral segmentation",
      description:
        "K-Means clustering groups retail and commercial accounts by transaction velocity, digital adoption, and balance stability."
    },
    {
      icon: Sliders,
      title: "What-if sensitivity simulator",
      description:
        "Test how changes in product holdings, digital engagement, or complaint resolution alter predicted churn probability."
    },
    {
      icon: Sparkles,
      title: "Relationship manager playbooks",
      description:
        "Prioritized retention queues pairing high-exposure accounts with concrete service recovery and cross-sell actions."
    },
    {
      icon: BarChart3,
      title: "Audit-ready reporting",
      description:
        "Role-based access control, immutable audit trails, and one-click CSV portfolio exports for risk committees."
    }
  ];

  const shapPreviewDrivers = [
    { label: "Engagement score", impact: -0.63, type: "protective" },
    { label: "Unresolved complaints", impact: 0.58, type: "risk" },
    { label: "Relationship tenure", impact: -0.49, type: "protective" },
    { label: "Balance volatility", impact: 0.44, type: "risk" }
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f4f4f5] selection:bg-white selection:text-black font-grotesk overflow-x-hidden relative">
      <ScrollProgressBar />

      {/* Quiet Top Navigation */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-[#09090b]/85 border-b border-[#222226] px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <CmdLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-400">
            <button
              type="button"
              onClick={() => scrollTo("terminal")}
              className="hover:text-white transition-colors"
            >
              Terminal
            </button>
            <button
              type="button"
              onClick={() => scrollTo("pipeline")}
              className="hover:text-white transition-colors"
            >
              Pipeline
            </button>
            <button
              type="button"
              onClick={() => scrollTo("capabilities")}
              className="hover:text-white transition-colors"
            >
              Capabilities
            </button>
            <a
              href="/churn-analytics.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Churn Analytics
            </a>
            <a
              href="/architecture.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="bg-white text-black hover:bg-zinc-200 transition-colors font-medium text-xs px-4 py-2 rounded-lg flex items-center gap-1.5"
              >
                <span>Open Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-xs font-medium text-zinc-400 hover:text-white transition-colors px-2 py-1"
                >
                  Sign in
                </Link>
                <Link
                  to="/login"
                  className="bg-white text-black hover:bg-zinc-200 transition-colors font-medium text-xs px-4 py-2 rounded-lg flex items-center gap-1.5"
                >
                  <span>Get started</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 1. HERO SECTION */}
      <section
        id="overview"
        className="pt-20 pb-16 px-6 max-w-5xl mx-auto text-center"
      >
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
          className="space-y-6 max-w-3xl mx-auto"
        >
          <h1 className="text-4xl sm:text-5xl md:text-[60px] font-normal tracking-[-0.03em] text-white leading-[1.08]">
            Closing the gap between churn prediction and retention strategy
          </h1>
          <p className="text-base sm:text-[17px] text-zinc-400 max-w-2xl mx-auto font-normal leading-relaxed">
            Calibrated machine learning and explainable risk intelligence for institutional banking portfolios
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="w-full sm:w-auto bg-white text-black hover:bg-zinc-200 font-medium text-sm px-6 py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <span>{isAuthenticated ? "Enter Console" : "Get started"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/dashboard"
              className="w-full sm:w-auto bg-[#131316] hover:bg-[#1a1a1f] text-zinc-200 border border-[#222226] font-medium text-sm px-6 py-3 rounded-lg transition-colors flex items-center justify-center"
            >
              <span>Explore Analytics Console</span>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* 2. 3D SCROLL-UNFOLDING TERMINAL PREVIEW */}
      <section id="terminal" className="max-w-5xl mx-auto px-6 pb-24">
        <Perspective3DShowcase>
          <div className="rounded-2xl bg-[#121216] border border-[#222226] shadow-[0_32px_80px_rgba(0,0,0,0.75)] overflow-hidden">
            {/* Terminal Top Bar */}
            <div className="px-5 py-3 border-b border-[#222226] bg-[#141418] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-mono text-zinc-300">BankShield-Hybrid</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                5-Fold Calibrated Stacking
              </span>
            </div>

            {/* Inner Workspace Preview */}
            <div className="p-6 sm:p-8 space-y-6">
              {/* Top KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[#18181c] border border-[#222226] p-4 rounded-xl">
                  <div className="text-xs text-zinc-400">Portfolio attrition</div>
                  <div className="text-2xl font-medium font-mono tabular-nums text-white mt-1">
                    18.4%
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 mt-1">
                    -2.3% vs prior 30d
                  </div>
                </div>
                <div className="bg-[#18181c] border border-[#222226] p-4 rounded-xl">
                  <div className="text-xs text-zinc-400">Monitored deposits</div>
                  <div className="text-2xl font-medium font-mono tabular-nums text-white mt-1">
                    ₹15.7 Cr
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 mt-1">
                    1,200 active accounts
                  </div>
                </div>
                <div className="bg-[#18181c] border border-[#222226] p-4 rounded-xl">
                  <div className="text-xs text-zinc-400">Critical watchlist</div>
                  <div className="text-2xl font-medium font-mono tabular-nums text-white mt-1">
                    218
                  </div>
                  <div className="text-[11px] font-mono text-red-400 mt-1">
                    Priority RM outreach
                  </div>
                </div>
                <div className="bg-[#18181c] border border-[#222226] p-4 rounded-xl">
                  <div className="text-xs text-zinc-400">Holdout ROC-AUC</div>
                  <div className="text-2xl font-medium font-mono tabular-nums text-white mt-1">
                    0.9980
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 mt-1">
                    Brier score 0.0121
                  </div>
                </div>
              </div>

              {/* Asymmetric Split: SHAP Drivers + Priority Account */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-[#18181c] border border-[#222226] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-200 font-medium">SHAP driver attribution</span>
                    <span className="font-mono text-zinc-500 text-[11px]">Pearson / Log-odds</span>
                  </div>
                  <div className="space-y-2.5">
                    {shapPreviewDrivers.map((d) => {
                      const isRisk = d.type === "risk";
                      const widthPct = Math.min(100, Math.abs(d.impact) * 120);
                      return (
                        <div key={d.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-300">{d.label}</span>
                            <span
                              className={`font-mono tabular-nums ${
                                isRisk ? "text-red-400" : "text-emerald-400"
                              }`}
                            >
                              {d.impact > 0 ? `+${d.impact.toFixed(2)}` : d.impact.toFixed(2)}
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#09090b] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isRisk ? "bg-red-500/80" : "bg-emerald-500/80"
                              }`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-[#18181c] border border-[#222226] rounded-xl p-4 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-200 font-medium">Priority watchlist</span>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-red-950/60 text-red-400 border border-red-600/30">
                        CRITICAL 94.2%
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#222226] space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Account</span>
                        <span className="font-mono text-white">CUST-94812</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Balance</span>
                        <span className="font-mono tabular-nums text-white">₹8,42,000</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Open grievances</span>
                        <span className="font-mono text-red-400">2 unresolved</span>
                      </div>
                    </div>
                  </div>
                  <Link
                    to="/login"
                    className="text-xs font-medium text-zinc-200 hover:text-white flex items-center justify-between pt-3 border-t border-[#222226] transition-colors"
                  >
                    <span>Launch institutional console</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Perspective3DShowcase>
      </section>

      {/* 3. PIPELINE SHOWCASE */}
      <section
        id="pipeline"
        className="max-w-5xl mx-auto px-6 py-20 border-t border-[#18181c]"
      >
        <ScrollReveal>
          <div className="max-w-2xl space-y-2 mb-10">
            <h2 className="text-2xl sm:text-3xl font-normal text-white tracking-[-0.02em]">
              Six-stage telemetry and calibration pipeline
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Select any stage in the orbital model to inspect ingestion, Platt calibration, K-Means clustering, and counterfactual simulation.
            </p>
          </div>
        </ScrollReveal>

        <Perspective3DShowcase interactiveTilt={false}>
          <div className="w-full h-[580px] rounded-2xl bg-[#121216] border border-[#222226] overflow-hidden relative flex items-center justify-center">
            <RadialOrbitalTimeline
              timelineData={bankingPipelineTimelineData}
              isHeroBackground={false}
              radius={200}
            />
          </div>
        </Perspective3DShowcase>
      </section>

      {/* 4. CAPABILITIES SPECIFICATION GRID (Minimal, no identical icon-box cards) */}
      <section
        id="capabilities"
        className="max-w-5xl mx-auto px-6 py-20 border-t border-[#18181c]"
      >
        <ScrollReveal>
          <div className="max-w-2xl space-y-2 mb-12">
            <h2 className="text-2xl sm:text-3xl font-normal text-white tracking-[-0.02em]">
              Built for risk officers and portfolio managers
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Every scoring, segmentation, and retention workflow unified in one auditable workspace.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-[#222226]">
          {capabilities.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <ScrollReveal
                key={cap.title}
                delay={idx * 0.04}
                y={12}
                className="p-6 sm:p-7 border-r border-b border-[#222226] bg-[#09090b] hover:bg-[#121216] transition-colors"
              >
                <div className="flex items-start gap-4">
                  <Icon
                    className="w-4 h-4 text-zinc-400 mt-1 shrink-0"
                    strokeWidth={1.5}
                  />
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-medium text-white">
                      {cap.title}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {cap.description}
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* 5. CLOSING ACTION */}
      <section className="max-w-5xl mx-auto px-6 py-20 border-t border-[#18181c]">
        <ScrollReveal>
          <div className="rounded-2xl bg-[#121216] border border-[#222226] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-normal text-white tracking-[-0.02em]">
                Ready to monitor your customer portfolio
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Access the calibrated churn engine, SHAP drivers, and retention playbooks.
              </p>
            </div>
            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="shrink-0 inline-flex items-center justify-center gap-2 bg-white text-black hover:bg-zinc-200 font-medium text-sm px-6 py-3 rounded-lg transition-colors"
            >
              <span>{isAuthenticated ? "Open Console" : "Launch Platform"}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </ScrollReveal>
      </section>

      {/* 6. FOOTER */}
      <footer className="border-t border-[#18181c] py-8 px-6 text-xs text-zinc-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CmdLogo size="sm" showSubtitle={false} />
            <span className="text-zinc-600">&bull;</span>
            <span className="text-zinc-400">Churn Modeling &amp; Decision Engine</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="/churn-analytics.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Churn Analytics
            </a>
            <a
              href="/architecture.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Architecture
            </a>
            <Link to="/login" className="hover:text-white transition-colors">
              Sign in
            </Link>
            <Link to="/dashboard" className="hover:text-white transition-colors">
              Dashboard
            </Link>
            <Link to="/reports" className="hover:text-white transition-colors">
              Reports
            </Link>
          </div>
          <div>&copy; {new Date().getFullYear()} cmd.</div>
        </div>
      </footer>

      {/* Floating Scroll Navigation */}
      <FloatingScrollNav
        items={floatingNavItems}
        ctaLabel={isAuthenticated ? "Console" : "Launch"}
        onCtaClick={() => navigate(isAuthenticated ? "/dashboard" : "/login")}
      />
    </div>
  );
};

export default Landing;
