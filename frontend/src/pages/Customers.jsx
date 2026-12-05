import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { customerApi, organizationApi } from "../services/api";
import { PageHeader } from "../components/layout/PageHeader";
import { CustomerTable } from "../components/customers/CustomerTable";
import { CustomerCard } from "../components/customers/CustomerCard";
import { Button } from "../components/ui/button";
import { ErrorBanner } from "../components/common/ErrorBanner";
import { useDebounce } from "../hooks/useDebounce";
import {
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  RefreshCw,
  AlertCircle
} from "lucide-react";

export const Customers = () => {
  const [searchParams] = useSearchParams();
  const initialRisk = searchParams.get("risk") || "ALL";
  const initialSegment = searchParams.get("segment") || "ALL";
  const initialStateId = searchParams.get("stateId") || "ALL";
  const initialBranchId = searchParams.get("branchId") || "ALL";

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [risk, setRisk] = useState(initialRisk);
  const [segment, setSegment] = useState(initialSegment);
  const [stateId, setStateId] = useState(initialStateId);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [city, setCity] = useState("ALL");
  const [states, setStates] = useState([]);
  const [branches, setBranches] = useState([]);
  const [viewMode, setViewMode] = useState("table");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const debouncedSearch = useDebounce(search, 300);

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = { page, limit: 12 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (risk !== "ALL") params.risk = risk;
      if (segment !== "ALL") params.segment = segment;
      if (stateId !== "ALL") params.stateId = stateId;
      if (branchId !== "ALL") params.branchId = branchId;
      if (city !== "ALL") params.city = city;

      const res = await customerApi.getCustomers(params);
      setCustomers(res.data.customers || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      console.error("Failed to fetch customers:", err);
      setError("Unable to retrieve customer records from the database service. Verify backend connection.");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, risk, segment, stateId, branchId, city]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    setStateId(searchParams.get("stateId") || "ALL");
    setBranchId(searchParams.get("branchId") || "ALL");
  }, [searchParams]);

  useEffect(() => {
    organizationApi.getStates()
      .then((res) => setStates(res.data.states || []))
      .catch(() => setStates([]));
    organizationApi.getBranches()
      .then((res) => setBranches(res.data.branches || []))
      .catch(() => setBranches([]));
  }, []);

  const cityOptions = useMemo(() => {
    const cities = new Set(customers.map((c) => c.city).filter(Boolean));
    if (city !== "ALL") cities.add(city);
    return Array.from(cities).sort();
  }, [customers, city]);

  const branchOptions = useMemo(
    () => branches.filter((b) => stateId === "ALL" || b.stateId === stateId),
    [branches, stateId]
  );

  const handleStateFilter = (val) => {
    setStateId(val);
    setBranchId("ALL");
    setPage(1);
  };

  const handleBranchFilter = (val) => {
    setBranchId(val);
    setPage(1);
  };

  const handleCityFilter = (val) => {
    setCity(val);
    setPage(1);
  };

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleRiskFilter = (val) => {
    setRisk(val);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="CUSTOMER INTELLIGENCE"
        title="Institutional Customer Directory"
        subtitle="Explore retail and commercial account profiles, behavioral risk indicators, and predicted attrition scores."
        action={
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-surface-subtle border border-border rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`p-2 rounded-md transition-colors focus:outline-none focus:ring-1 focus:ring-primary ${
                  viewMode === "table"
                    ? "bg-primary text-white"
                    : "text-muted hover:text-white"
                }`}
                title="Table View"
                aria-label="Switch to Table View"
                aria-pressed={viewMode === "table"}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-md transition-colors focus:outline-none focus:ring-1 focus:ring-primary ${
                  viewMode === "grid"
                    ? "bg-primary text-white"
                    : "text-muted hover:text-white"
                }`}
                title="Grid Cards View"
                aria-label="Switch to Grid View"
                aria-pressed={viewMode === "grid"}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={fetchCustomers}
              icon={RefreshCw}
              aria-label="Refresh customer list"
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <div className="bg-surface border border-border rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="customer-search"
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search by customer name or ID..."
            aria-label="Search customers by name or ID"
            className="w-full bg-surface-subtle border border-border rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary font-mono"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div className="flex items-center gap-1.5 text-muted shrink-0">
            <Filter className="w-3.5 h-3.5" />
            <span>RISK TIER:</span>
          </div>
          {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => handleRiskFilter(r)}
              aria-pressed={risk === r}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors focus:outline-none focus:ring-1 focus:ring-primary ${
                risk === r
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-surface-subtle text-zinc-300 hover:text-white border-border"
              }`}
            >
              {r}
            </button>
          ))}
          <select
            id="customer-state-filter"
            value={stateId}
            onChange={(e) => handleStateFilter(e.target.value)}
            aria-label="Filter by state"
            className="bg-surface-subtle border border-border rounded-md px-2 py-1.5 text-[11px] text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">ALL STATES</option>
            {states.map((s) => (
              <option key={s.stateId} value={s.stateId}>{s.stateName}</option>
            ))}
          </select>
          <select
            id="customer-branch-filter"
            value={branchId}
            onChange={(e) => handleBranchFilter(e.target.value)}
            aria-label="Filter by branch"
            className="bg-surface-subtle border border-border rounded-md px-2 py-1.5 text-[11px] text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">ALL BRANCHES</option>
            {branchOptions.map((b) => (
              <option key={b.branchId} value={b.branchId}>{b.branchName}</option>
            ))}
          </select>
          <select
            id="customer-city-filter"
            value={city}
            onChange={(e) => handleCityFilter(e.target.value)}
            aria-label="Filter by city"
            className="bg-surface-subtle border border-border rounded-md px-2 py-1.5 text-[11px] text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">ALL CITIES</option>
            {cityOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Error Recovery Banner */}
      <ErrorBanner error={error} onRetry={fetchCustomers} />

      {/* Results Section */}
      {viewMode === "table" ? (
        <CustomerTable customers={customers} loading={loading} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customers.map((c) => (
            <CustomerCard key={c.customerId} customer={c} />
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      <div className="bg-surface border border-border rounded-xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-muted">
        <div className="text-center sm:text-left">
          Showing page <span className="text-white font-bold">{pagination.page}</span> of{" "}
          <span className="text-white font-bold">{pagination.totalPages}</span> (
          {pagination.total} total accounts)
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            icon={ChevronLeft}
            aria-label="Previous page"
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pagination.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Next page"
          >
            Next &rarr;
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Customers;
