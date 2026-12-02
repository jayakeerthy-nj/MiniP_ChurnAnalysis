import React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const STATE_NAMES = {
  "ST-KA": "Karnataka",
  "ST-MH": "Maharashtra",
  "ST-TN": "Tamil Nadu",
  "ST-TS": "Telangana",
  "ST-DL": "Delhi"
};

function branchStateFromId(branchId) {
  if (!branchId) return null;
  const parts = branchId.split("-");
  if (parts.length >= 2) {
    return `ST-${parts[1]}`;
  }
  return null;
}

export const HierarchyBreadcrumb = () => {
  const { user, hierarchyLevel } = useAuth();
  const location = useLocation();
  const params = useParams();

  const stateId = params.stateId || (params.branchId ? branchStateFromId(params.branchId) : user?.stateId);
  const branchId = params.branchId || user?.branchId;
  const customerId = params.id;

  const crumbs = [];

  if (hierarchyLevel === "NATIONAL") {
    crumbs.push({ label: "National HQ", to: "/dashboard" });
    if (location.pathname.startsWith("/states") && !params.stateId) {
      crumbs.push({ label: "States & Regions", to: "/states" });
    }
  }

  if (stateId && (hierarchyLevel === "NATIONAL" || hierarchyLevel === "STATE")) {
    const stateLabel = STATE_NAMES[stateId] || stateId;
    crumbs.push({
      label: stateLabel,
      to: hierarchyLevel === "STATE" && !branchId ? "/dashboard" : `/states/${stateId}`
    });
  }

  if (location.pathname === "/branches" && !branchId) {
    crumbs.push({ label: "Branch Network", to: "/branches" });
  }

  if (branchId && (location.pathname.startsWith("/branches/") || hierarchyLevel === "BRANCH")) {
    crumbs.push({
      label: branchId,
      to: hierarchyLevel === "BRANCH" ? "/dashboard" : `/branches/${branchId}`
    });
  }

  if (location.pathname.startsWith("/customers")) {
    crumbs.push({ label: "Customers", to: "/customers" });
    if (customerId) {
      crumbs.push({ label: customerId, to: `/customers/${customerId}` });
    }
  }

  if (crumbs.length === 0) {
    crumbs.push({ label: "Console", to: "/dashboard" });
  }

  return (
    <nav aria-label="Organizational hierarchy breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs font-mono text-zinc-400">
      <span className="text-zinc-500">cmd.</span>
      {crumbs.map((c, idx) => {
        const isLast = idx === crumbs.length - 1;
        return (
          <React.Fragment key={`${c.label}-${idx}`}>
            <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />
            {isLast ? (
              <span className="text-zinc-100 font-medium truncate max-w-[160px]">{c.label}</span>
            ) : (
              <Link to={c.to} className="hover:text-white transition-colors truncate max-w-[140px]">
                {c.label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default HierarchyBreadcrumb;
