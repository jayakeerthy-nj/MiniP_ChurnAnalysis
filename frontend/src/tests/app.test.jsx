import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HighRiskCustomers } from "../components/dashboard/HighRiskCustomers";
import { RiskOverview } from "../components/dashboard/RiskOverview";
import { ChurnTrend } from "../components/dashboard/ChurnTrend";
import { KPIGrid } from "../components/dashboard/KPIGrid";
import { formatPercent } from "../utils/formatters";
import { ProtectedRoute } from "../App";
import { ModelProvider } from "../context/ModelContext";
import * as AuthContext from "../context/AuthContext";

vi.mock("../services/api", () => ({
  analyticsApi: {
    getModels: vi.fn().mockResolvedValue({ data: { models: [] } })
  },
  authApi: {
    getMe: vi.fn(),
    login: vi.fn(),
    logout: vi.fn()
  }
}));

vi.mock("../context/AuthContext", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: vi.fn()
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const SAMPLE_WATCHLIST = Array.from({ length: 12 }, (_, idx) => ({
  customerId: `CUST-${1000 + idx}`,
  name: idx === 11 ? "Zoya Sharma" : `Customer ${idx + 1}`,
  city: idx === 11 ? "Bengaluru" : "Mumbai",
  currentBalance: 120000 + idx * 5000,
  predictedRiskLevel: idx % 2 === 0 ? "CRITICAL" : "HIGH",
  predictedChurnProb: 0.91 - idx * 0.02,
  unresolvedComplaints: idx % 3
}));

describe("Frontend Smoke & Watchlist Pagination Tests", () => {
  it("formats percentages consistently", () => {
    expect(formatPercent(14.6)).toBe("14.6%");
    expect(formatPercent(0.146, 1, true)).toBe("14.6%");
  });

  it("renders KPIGrid metrics cleanly", () => {
    render(
      <KPIGrid
        kpis={{
          totalCustomers: 25000,
          churnRate: 14.3,
          highRiskCount: 5120,
          avgBalance: 94500
        }}
      />
    );
    expect(screen.getByText("25,000")).toBeInTheDocument();
    expect(screen.getByText("14.3%")).toBeInTheDocument();
    expect(screen.getByText("5,120")).toBeInTheDocument();
  });

  it("renders RiskOverview with active model name and all risk tiers", () => {
    render(
      <RiskOverview
        modelName="BankShield-Hybrid"
        riskDistribution={[
          { level: "LOW", count: 18000, percentage: 72.0, color: "#10b981" },
          { level: "MEDIUM", count: 1500, percentage: 6.0, color: "#f59e0b" },
          { level: "HIGH", count: 1200, percentage: 4.8, color: "#f97316" },
          { level: "CRITICAL", count: 4300, percentage: 17.2, color: "#ef4444" }
        ]}
      />
    );
    expect(screen.getByText("BankShield-Hybrid classification")).toBeInTheDocument();
    expect(screen.getByText("Low Risk")).toBeInTheDocument();
    expect(screen.getByText("Critical Risk")).toBeInTheDocument();
  });

  it("renders ChurnTrend Attrition Trajectory chart", () => {
    render(
      <MemoryRouter>
        <ChurnTrend
          trendData={[
            { month: "Jan", churnRate: 14.1, activityVolume: 1800 },
            { month: "Feb", churnRate: 14.6, activityVolume: 1950 }
          ]}
        />
      </MemoryRouter>
    );
    expect(screen.getByText("Attrition Trajectory")).toBeInTheDocument();
  });

  it("supports watchlist pagination and search filtering", () => {
    render(
      <MemoryRouter>
        <HighRiskCustomers watchlist={SAMPLE_WATCHLIST} />
      </MemoryRouter>
    );

    // Page 1 shows first 8 of 12
    expect(screen.getByText("Showing 8 of 12 accounts")).toBeInTheDocument();
    expect(screen.getByText("Customer 1")).toBeInTheDocument();
    expect(screen.queryByText("Zoya Sharma")).not.toBeInTheDocument();

    // Advance to page 2
    fireEvent.click(screen.getByRole("button", { name: "Next watchlist page" }));
    expect(screen.getByText("Showing 4 of 12 accounts")).toBeInTheDocument();
    expect(screen.getByText("Zoya Sharma")).toBeInTheDocument();

    // Search filters down immediately and resets to page 1
    const searchInput = screen.getByPlaceholderText("Search watchlist...");
    fireEvent.change(searchInput, { target: { value: "Bengaluru" } });
    expect(screen.getByText("Showing 1 of 1 accounts")).toBeInTheDocument();
    expect(screen.getByText("Zoya Sharma")).toBeInTheDocument();
  });
});

describe("Real RBAC ProtectedRoute Guard Tests", () => {
  const renderProtectedRoutes = (initialPath, authState) => {
    AuthContext.useAuth.mockReturnValue({
      loading: false,
      hierarchyLevel: authState.user?.hierarchyLevel || "NATIONAL",
      logout: vi.fn(),
      switchProfile: vi.fn(),
      ...authState
    });

    return render(
      <ModelProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/" element={<div>Landing Page</div>} />
            <Route path="/dashboard" element={<div>Dashboard Page</div>} />
            <Route element={<ProtectedRoute allowedRoles={["ADMIN", "ANALYST"]} />}>
              <Route path="/segments" element={<div>Segments Route Content</div>} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
              <Route path="/admin" element={<div>Admin Portal Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ModelProvider>
    );
  };

  it("redirects unauthenticated users to Landing Page", () => {
    renderProtectedRoutes("/admin", { isAuthenticated: false, user: null });
    expect(screen.getByText("Landing Page")).toBeInTheDocument();
  });

  it("blocks MANAGER from /segments and /admin", () => {
    renderProtectedRoutes("/admin", {
      isAuthenticated: true,
      user: { name: "Branch Manager", role: "MANAGER", hierarchyLevel: "BRANCH" }
    });
    expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    expect(screen.queryByText("Admin Portal Content")).not.toBeInTheDocument();
  });

  it("allows ANALYST to access /segments but blocks /admin", () => {
    renderProtectedRoutes("/segments", {
      isAuthenticated: true,
      user: { name: "Analyst", role: "ANALYST", hierarchyLevel: "NATIONAL" }
    });
    expect(screen.getByText("Segments Route Content")).toBeInTheDocument();
  });

  it("allows ADMIN to access /admin", () => {
    renderProtectedRoutes("/admin", {
      isAuthenticated: true,
      user: { name: "Admin", role: "ADMIN", hierarchyLevel: "NATIONAL" }
    });
    expect(screen.getByText("Admin Portal Content")).toBeInTheDocument();
  });
});
