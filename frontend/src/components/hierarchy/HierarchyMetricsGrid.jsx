import React from "react";
import { formatCurrency, formatNumber, formatPercent } from "../../utils/formatters";

export const HierarchyMetricsGrid = ({ items = [] }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl bg-[#121216] border border-[#222226] p-4 flex flex-col justify-between"
        >
          <span className="text-[11px] text-zinc-400 font-medium">{item.label}</span>
          <div className="text-xl sm:text-2xl font-medium font-mono tabular-nums text-white mt-1.5">
            {item.format === "currency"
              ? formatCurrency(item.value)
              : item.format === "percent"
              ? formatPercent(item.value)
              : formatNumber(item.value)}
          </div>
          {item.sub && (
            <span className={`text-[11px] font-mono mt-1 ${item.subColor || "text-zinc-500"}`}>
              {item.sub}
            </span>
          )}
        </div>
      ))}
    </div>
  );
};

export default HierarchyMetricsGrid;
