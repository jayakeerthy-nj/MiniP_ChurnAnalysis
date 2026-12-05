import test from "node:test";
import assert from "node:assert";
import { connectDB, disconnectDB, query } from "../config/db.js";
import { analyticsService } from "../services/analyticsService.js";
import { hierarchicalAnalytics } from "../services/hierarchicalAnalytics.js";
import { mlClientService } from "../services/mlClientService.js";

test("Backend PostgreSQL Integration Suite", async (t) => {
  await connectDB();

  await t.test("PostgreSQL has seeded users", async () => {
    const res = await query<{ role: string }>(`SELECT role FROM users WHERE email = $1 LIMIT 1`, ["admin@bank.com"]);
    assert.ok(res.rows[0], "Admin user should exist");
    assert.strictEqual(res.rows[0].role, "ADMIN");
  });

  await t.test("PostgreSQL has populated customers and features", async () => {
    const countRes = await query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM customers`);
    const count = countRes.rows[0]?.count || 0;
    assert.ok(count >= 1000, `Expected >= 1000 customers, got ${count}`);

    const featRes = await query<{ engagementScore: number; currentBalance: number }>(
      `SELECT engagement_score AS "engagementScore", current_balance AS "currentBalance"
       FROM customer_features WHERE customer_id = $1 LIMIT 1`,
      ["CUST-1001"]
    );
    const features = featRes.rows[0];
    assert.ok(features, "Features record for CUST-1001 should exist");
    assert.ok(typeof features.engagementScore === "number");
    assert.ok(features.currentBalance >= 0);
  });

  await t.test("Analytics Service returns real calculated KPIs", async () => {
    const overview = await analyticsService.getDashboardOverview();
    assert.ok(overview.kpis.totalCustomers >= 1000);
    assert.ok(overview.kpis.totalBalance > 0);
    assert.strictEqual(overview.riskDistribution.length, 4);
    assert.strictEqual(
      overview.kpis.highRiskCount,
      overview.kpis.highOnlyCount + overview.kpis.criticalRiskCount,
      "analyticsService highRiskCount must match HIGH + CRITICAL contract"
    );
    assert.strictEqual(overview.monthlyTrend.length, 12);

    const nat = await hierarchicalAnalytics.getNationalAnalytics();
    assert.ok(nat.kpis.totalCustomers >= 1000);
    assert.strictEqual(nat.stateComparison.length, 5);
    assert.strictEqual(nat.monthlyTrend.length, 12);
    assert.strictEqual(
      nat.kpis.highRiskCount,
      nat.kpis.highOnlyCount + nat.kpis.criticalRiskCount
    );
  });

  await t.test("ML Client Service returns structured risk predictions", async () => {
    const features = {
      currentBalance: 85000,
      transactionsPerMonth: 12,
      digitalUsagePercentage: 60,
      unresolvedComplaints: 0,
      numberOfProducts: 3,
      tenureMonths: 24,
      creditScore: 720
    };
    const pred = await mlClientService.predictChurn(features);
    assert.ok(pred.churnProbability >= 0 && pred.churnProbability <= 1);
    assert.ok(["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(pred.riskLevel));
    assert.ok(Array.isArray(pred.topRiskFactors));
  });

  await disconnectDB();
});
