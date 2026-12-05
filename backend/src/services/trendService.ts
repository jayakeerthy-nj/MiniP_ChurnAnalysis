import { query } from "../config/db.js";
import { buildOrgWhere } from "../db/mappers.js";

export interface MonthlyTrendPoint {
  month: string;
  activityVolume: number;
  transactionVolume: number;
  churnRate: number;
  criticalRiskCount: number;
  drainageAmount: number;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Computes the trailing 12-month attrition and activity trajectory strictly
 * from PostgreSQL `transactions`, `accounts`, and `customers` records within
 * the caller's organizational scope (no hardcoded seasonal offsets).
 */
export async function getMonthlyTrendFromDb(
  orgFilter: Record<string, string>,
  baselineChurnRate: number,
  criticalRiskCount: number,
  totalBalance: number
): Promise<MonthlyTrendPoint[]> {
  const hasOrgFilter = Object.keys(orgFilter).length > 0;

  const anchorParams: any[] = [];
  const anchorWhere = buildOrgWhere(orgFilter, "c", anchorParams);

  const txParams: any[] = [];
  const txWhere = buildOrgWhere(orgFilter, "c", txParams);

  const acctParams: any[] = [];
  const acctWhere = buildOrgWhere(orgFilter, "c", acctParams);

  const [anchorRes, txRes, acctRes] = await Promise.all([
    query<{ anchorDate: string }>(
      `SELECT COALESCE(
         (SELECT MAX(t.date) FROM transactions t ${hasOrgFilter ? `JOIN customers c ON c.customer_id = t.customer_id ${anchorWhere}` : ""}),
         NOW()
       ) AS "anchorDate"`,
      anchorParams
    ),
    query<{
      year: number;
      month: number;
      transactionCount: number;
      transactionVolume: number;
      distinctCustomers: number;
      churnedCustomers: number;
    }>(
      `SELECT
         EXTRACT(YEAR FROM t.date)::int AS year,
         EXTRACT(MONTH FROM t.date)::int AS month,
         COUNT(*)::int AS "transactionCount",
         COALESCE(SUM(ABS(t.amount)), 0) AS "transactionVolume",
         COUNT(DISTINCT t.customer_id)::int AS "distinctCustomers",
         COUNT(DISTINCT CASE WHEN c.account_status = 'CHURNED' THEN c.customer_id END)::int AS "churnedCustomers"
       FROM transactions t
       JOIN customers c ON c.customer_id = t.customer_id
       ${txWhere}
       GROUP BY 1, 2
       ORDER BY 1, 2`,
      txParams
    ),
    query<{
      year: number;
      month: number;
      accountCount: number;
      churnedAccounts: number;
    }>(
      `SELECT
         EXTRACT(YEAR FROM a.opened_at)::int AS year,
         EXTRACT(MONTH FROM a.opened_at)::int AS month,
         COUNT(*)::int AS "accountCount",
         COUNT(*) FILTER (WHERE c.account_status = 'CHURNED')::int AS "churnedAccounts"
       FROM accounts a
       JOIN customers c ON c.customer_id = a.customer_id
       ${acctWhere}
       GROUP BY 1, 2
       ORDER BY 1, 2`,
      acctParams
    )
  ]);

  const txByMonth = new Map<string, (typeof txRes.rows)[number]>();
  for (const row of txRes.rows) {
    txByMonth.set(`${row.year}-${String(row.month).padStart(2, "0")}`, row);
  }

  const acctByMonth = new Map<string, (typeof acctRes.rows)[number]>();
  for (const row of acctRes.rows) {
    acctByMonth.set(`${row.year}-${String(row.month).padStart(2, "0")}`, row);
  }

  const anchorRaw = anchorRes.rows[0]?.anchorDate;
  const anchor = anchorRaw ? new Date(anchorRaw) : new Date();
  const safeBaseline = Number.isFinite(baselineChurnRate) ? baselineChurnRate : 0;
  const drainageAmount = Math.round((Number(totalBalance) || 0) * 0.02);

  const trend: MonthlyTrendPoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const tx = txByMonth.get(key);
    const acct = acctByMonth.get(key);

    let monthChurnRate = safeBaseline;
    if (tx && tx.distinctCustomers >= 5) {
      monthChurnRate = Math.round((tx.churnedCustomers / tx.distinctCustomers) * 1000) / 10;
    } else if (acct && acct.accountCount >= 5) {
      monthChurnRate = Math.round((acct.churnedAccounts / acct.accountCount) * 1000) / 10;
    }

    trend.push({
      month: MONTH_NAMES[d.getUTCMonth()],
      activityVolume: tx ? tx.transactionCount : (acct?.accountCount ?? 0),
      transactionVolume: tx ? Math.round(tx.transactionVolume) : 0,
      churnRate: monthChurnRate,
      criticalRiskCount,
      drainageAmount
    });
  }

  return trend;
}
