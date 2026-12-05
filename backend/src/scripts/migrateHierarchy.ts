import { connectDB, disconnectDB, query } from "../config/db.js";
import { STATES_SEED, buildBranchesSeed, assignCustomersToHierarchy } from "./organizationData.js";

/**
 * Idempotent PostgreSQL migration & hierarchy backfill script.
 */
async function migrateHierarchy() {
  console.log("🔄 Starting PostgreSQL hierarchical banking migration/backfill...");
  await connectDB();

  for (const st of STATES_SEED) {
    await query(
      `INSERT INTO states (state_id, state_name, state_code, region, country)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (state_id) DO NOTHING`,
      [st.stateId, st.stateName, st.stateCode, st.region, st.country || "India"]
    );
  }

  const branchesSeed = buildBranchesSeed();
  for (const { churnWeight: _cw, ...br } of branchesSeed) {
    await query(
      `INSERT INTO branches (branch_id, branch_name, branch_code, state_id, city, address, manager_name, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (branch_id) DO NOTHING`,
      [br.branchId, br.branchName, br.branchCode, br.stateId, br.city, br.address, br.managerName, br.status]
    );
  }
  console.log(`✅ Ensured ${STATES_SEED.length} states and ${branchesSeed.length} branches exist.`);

  const missingCustRes = await query<{ customerId: string; city: string; accountStatus: string }>(
    `SELECT customer_id AS "customerId", city, account_status AS "accountStatus"
     FROM customers WHERE state_id IS NULL OR branch_id IS NULL`
  );

  if (missingCustRes.rows.length > 0) {
    const featRes = await query<{ customerId: string; churn: number; predictedRiskLevel: string | null }>(
      `SELECT customer_id AS "customerId", churn, predicted_risk_level AS "predictedRiskLevel"
       FROM customer_features WHERE customer_id = ANY($1::text[])`,
      [missingCustRes.rows.map((c) => c.customerId)]
    );
    const churnMap = new Map<string, boolean>(
      featRes.rows.map((f) => [f.customerId, f.churn === 1 || f.predictedRiskLevel === "CRITICAL"])
    );
    const assignments = assignCustomersToHierarchy(missingCustRes.rows, branchesSeed, churnMap);

    const cids: string[] = [];
    const sids: string[] = [];
    const bids: string[] = [];
    for (const c of missingCustRes.rows) {
      const org = assignments.get(c.customerId);
      if (!org) continue;
      cids.push(c.customerId);
      sids.push(org.stateId);
      bids.push(org.branchId);
    }

    if (cids.length > 0) {
      await query(
        `UPDATE customers AS c SET state_id = v.state_id, branch_id = v.branch_id
         FROM UNNEST($1::text[], $2::text[], $3::text[]) AS v(customer_id, state_id, branch_id)
         WHERE c.customer_id = v.customer_id`,
        [cids, sids, bids]
      );
      await query(
        `UPDATE customer_features AS cf SET state_id = v.state_id, branch_id = v.branch_id
         FROM UNNEST($1::text[], $2::text[], $3::text[]) AS v(customer_id, state_id, branch_id)
         WHERE cf.customer_id = v.customer_id`,
        [cids, sids, bids]
      );
      console.log(`✅ Backfilled organizational hierarchy on ${cids.length} customers & feature records.`);
    }
  } else {
    const synced = await query(
      `UPDATE customer_features cf
       SET state_id = c.state_id, branch_id = c.branch_id
       FROM customers c
       WHERE cf.customer_id = c.customer_id
         AND (cf.state_id IS NULL OR cf.branch_id IS NULL)
         AND c.state_id IS NOT NULL AND c.branch_id IS NOT NULL`
    );
    console.log(
      synced.rowCount && synced.rowCount > 0
        ? `✅ Synced organizational hierarchy on ${synced.rowCount} feature records.`
        : "✅ All Customer and CustomerFeatures records already have organizational assignments."
    );
  }

  await query(`UPDATE users SET hierarchy_level = 'NATIONAL' WHERE hierarchy_level IS NULL`);
  await disconnectDB();
  console.log("🎉 Migration complete.");
}

migrateHierarchy().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
