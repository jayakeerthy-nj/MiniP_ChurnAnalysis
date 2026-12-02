import test from "node:test";
import assert from "node:assert";
import { STATES_SEED, buildBranchesSeed, assignCustomersToHierarchy } from "../scripts/organizationData.js";
import {
  resolveHierarchyScope,
  resolveScopedFilter,
  canAccessState,
  canAccessCustomer
} from "../middleware/hierarchy.js";
import { OrgScope } from "../middleware/auth.js";

test("Hierarchical Banking Intelligence Unit & RBAC Suite", async (t) => {
  await t.test("Organization seed generates 5 states and 100 branches (20 per state)", () => {
    assert.strictEqual(STATES_SEED.length, 5);
    const branches = buildBranchesSeed();
    assert.strictEqual(branches.length, 100);

    const branchIds = new Set(branches.map((b) => b.branchId));
    const branchCodes = new Set(branches.map((b) => b.branchCode));
    assert.strictEqual(branchIds.size, 100);
    assert.strictEqual(branchCodes.size, 100);

    for (const st of STATES_SEED) {
      const count = branches.filter((b) => b.stateId === st.stateId).length;
      assert.strictEqual(count, 20, `Expected 20 branches for ${st.stateId}`);
    }
  });

  await t.test("Customer distribution assigns all customers to valid branches with realistic churn variance", () => {
    const branches = buildBranchesSeed();
    const branchStateMap = new Map(branches.map((b) => [b.branchId, b.stateId]));
    const sampleCustomers = Array.from({ length: 1000 }, (_, i) => ({
      customerId: `CUST-${1000 + i}`,
      city: ["Bengaluru", "Mumbai", "Chennai", "Hyderabad", "Delhi"][i % 5],
      accountStatus: i % 5 === 0 ? "CHURNED" : "ACTIVE"
    }));

    const assignments = assignCustomersToHierarchy(sampleCustomers, branches);
    assert.strictEqual(assignments.size, 1000);

    const branchCounts = new Map<string, { total: number; churned: number }>();
    for (const c of sampleCustomers) {
      const org = assignments.get(c.customerId);
      assert.ok(org, `Customer ${c.customerId} must have org assignment`);
      assert.strictEqual(branchStateMap.get(org.branchId), org.stateId);

      const cur = branchCounts.get(org.branchId) || { total: 0, churned: 0 };
      cur.total += 1;
      if (c.accountStatus === "CHURNED") cur.churned += 1;
      branchCounts.set(org.branchId, cur);
    }

    const rates = Array.from(branchCounts.values())
      .filter((v) => v.total >= 5)
      .map((v) => v.churned / v.total);
    const minRate = Math.min(...rates);
    const maxRate = Math.max(...rates);
    assert.ok(maxRate > minRate, "Branches should have varying churn rates");
  });

  await t.test("NATIONAL scope can access all states, customers, and drill down", async () => {
    const natScope: OrgScope = { level: "NATIONAL", stateId: null, branchId: null };
    assert.strictEqual(canAccessState(natScope, "ST-KA"), true);
    assert.strictEqual(canAccessState(natScope, "ST-MH"), true);
    assert.strictEqual(canAccessCustomer(natScope, { stateId: "ST-DL", branchId: "BR-DL-005" }), true);

    const res = await resolveScopedFilter(natScope, "ST-KA", undefined);
    assert.strictEqual(res.allowed, true);
    assert.deepStrictEqual(res.filter, { stateId: "ST-KA" });
  });

  await t.test("STATE scope is strictly locked to assigned state and blocks cross-state access", async () => {
    const kaScope: OrgScope = { level: "STATE", stateId: "ST-KA", branchId: null };
    assert.strictEqual(canAccessState(kaScope, "ST-KA"), true);
    assert.strictEqual(canAccessState(kaScope, "ST-MH"), false);
    assert.strictEqual(canAccessCustomer(kaScope, { stateId: "ST-KA", branchId: "BR-KA-001" }), true);
    assert.strictEqual(canAccessCustomer(kaScope, { stateId: "ST-MH", branchId: "BR-MH-001" }), false);

    // Attempting to override stateId via query params must be rejected
    const forbidden = await resolveScopedFilter(kaScope, "ST-MH", undefined);
    assert.strictEqual(forbidden.allowed, false);

    const selfAllowed = await resolveScopedFilter(kaScope, "ST-KA", undefined);
    assert.strictEqual(selfAllowed.allowed, true);
    assert.deepStrictEqual(selfAllowed.filter, { stateId: "ST-KA" });
  });

  await t.test("BRANCH scope is strictly locked to assigned branch and blocks state/other-branch access", async () => {
    const blrScope: OrgScope = { level: "BRANCH", stateId: "ST-KA", branchId: "BR-KA-001" };
    assert.strictEqual(canAccessState(blrScope, "ST-KA"), false);
    assert.strictEqual(canAccessCustomer(blrScope, { stateId: "ST-KA", branchId: "BR-KA-001" }), true);
    assert.strictEqual(canAccessCustomer(blrScope, { stateId: "ST-KA", branchId: "BR-KA-002" }), false);

    const forbiddenBranch = await resolveScopedFilter(blrScope, undefined, "BR-KA-002");
    assert.strictEqual(forbiddenBranch.allowed, false);

    const forbiddenState = await resolveScopedFilter(blrScope, "ST-MH", undefined);
    assert.strictEqual(forbiddenState.allowed, false);

    const selfAllowed = await resolveScopedFilter(blrScope, undefined, "BR-KA-001");
    assert.strictEqual(selfAllowed.allowed, true);
    assert.deepStrictEqual(selfAllowed.filter, { branchId: "BR-KA-001", stateId: "ST-KA" });
  });

  await t.test("resolveHierarchyScope rejects STATE/BRANCH users missing assigned IDs", () => {
    let statusCode = 200;
    let nextCalled = false;
    const mockRes: any = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      }
    };

    resolveHierarchyScope(
      { user: { userId: "U1", name: "X", email: "x@b.com", role: "MANAGER", hierarchyLevel: "STATE", stateId: null } } as any,
      mockRes,
      () => { nextCalled = true; }
    );
    assert.strictEqual(statusCode, 403);
    assert.strictEqual(nextCalled, false);
  });
});
