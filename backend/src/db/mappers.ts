/**
 * Shared SQL projection lists and parameterized filter builders so PostgreSQL
 * rows match the exact camelCase contracts expected by controllers, ML client,
 * and frontend components.
 */

export function buildOrgWhere(
  orgFilter: Record<string, string> = {},
  alias: string,
  params: any[],
  existingClauses: string[] = []
): string {
  const clauses = [...existingClauses];
  if (orgFilter.stateId) {
    params.push(orgFilter.stateId);
    clauses.push(`${alias}.state_id = $${params.length}`);
  }
  if (orgFilter.branchId) {
    params.push(orgFilter.branchId);
    clauses.push(`${alias}.branch_id = $${params.length}`);
  }
  return clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
}

export function customerFeaturesSelect(alias = "cf"): string {
  return `
    ${alias}.customer_id AS "customerId",
    ${alias}.current_balance AS "currentBalance",
    ${alias}.average_balance AS "averageBalance",
    ${alias}.minimum_balance AS "minimumBalance",
    ${alias}.maximum_balance AS "maximumBalance",
    ${alias}.balance_volatility AS "balanceVolatility",
    ${alias}.average_transaction_value AS "averageTransactionValue",
    ${alias}.monthly_transaction_value AS "monthlyTransactionValue",
    ${alias}.transactions_per_month AS "transactionsPerMonth",
    ${alias}.days_since_last_transaction AS "daysSinceLastTransaction",
    ${alias}.monthly_active_days AS "monthlyActiveDays",
    ${alias}.transaction_growth_rate AS "transactionGrowthRate",
    ${alias}.engagement_score AS "engagementScore",
    ${alias}.engagement_category AS "engagementCategory",
    ${alias}.score_breakdown AS "scoreBreakdown",
    ${alias}.number_of_products AS "numberOfProducts",
    ${alias}.has_credit_card AS "hasCreditCard",
    ${alias}.has_loan AS "hasLoan",
    ${alias}.has_investment AS "hasInvestment",
    ${alias}.has_insurance AS "hasInsurance",
    ${alias}.complaint_count AS "complaintCount",
    ${alias}.complaints_last_90_days AS "complaintsLast90Days",
    ${alias}.unresolved_complaints AS "unresolvedComplaints",
    ${alias}.average_resolution_time AS "averageResolutionTime",
    ${alias}.digital_usage_percentage AS "digitalUsagePercentage",
    ${alias}.mobile_login_frequency AS "mobileLoginFrequency",
    ${alias}.web_login_frequency AS "webLoginFrequency",
    ${alias}.digital_session_duration AS "digitalSessionDuration",
    ${alias}.age AS "age",
    ${alias}.income AS "income",
    ${alias}.credit_score AS "creditScore",
    ${alias}.tenure_months AS "tenureMonths",
    ${alias}.churn AS "churn",
    ${alias}.predicted_churn_prob AS "predictedChurnProb",
    ${alias}.predicted_risk_level AS "predictedRiskLevel",
    ${alias}.cluster AS "cluster",
    ${alias}.state_id AS "stateId",
    ${alias}.branch_id AS "branchId"
  `;
}
