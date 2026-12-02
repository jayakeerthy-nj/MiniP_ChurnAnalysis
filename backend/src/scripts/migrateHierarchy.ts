import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { State } from "../models/State.js";
import { Branch } from "../models/Branch.js";
import { Customer } from "../models/Customer.js";
import { CustomerFeatures } from "../models/CustomerFeatures.js";
import { User } from "../models/User.js";
import { STATES_SEED, buildBranchesSeed, assignCustomersToHierarchy } from "./organizationData.js";

/**
 * Idempotent migration & backfill script:
 * - Upserts 5 States and 100 Branches
 * - Assigns stateId and branchId to any Customer / CustomerFeatures missing them
 * - Ensures existing Users have hierarchyLevel set
 */
async function migrateHierarchy() {
  console.log("🔄 Starting hierarchical banking migration/backfill...");
  await connectDB();

  for (const st of STATES_SEED) {
    await State.updateOne({ stateId: st.stateId }, { $setOnInsert: st }, { upsert: true });
  }
  const branchesSeed = buildBranchesSeed();
  for (const { churnWeight, ...br } of branchesSeed) {
    await Branch.updateOne({ branchId: br.branchId }, { $setOnInsert: br }, { upsert: true });
  }
  console.log(`✅ Ensured ${STATES_SEED.length} states and ${branchesSeed.length} branches exist.`);

  const customersMissingOrg = await Customer.find({
    $or: [{ stateId: { $exists: false } }, { branchId: { $exists: false } }, { stateId: null }, { branchId: null }]
  }).select("customerId city accountStatus");

  if (customersMissingOrg.length > 0) {
    const featuresList = await CustomerFeatures.find({
      customerId: { $in: customersMissingOrg.map((c) => c.customerId) }
    }).select("customerId churn predictedRiskLevel");

    const churnMap = new Map<string, boolean>(
      featuresList.map((f) => [f.customerId, f.churn === 1 || f.predictedRiskLevel === "CRITICAL"])
    );
    const assignments = assignCustomersToHierarchy(customersMissingOrg, branchesSeed, churnMap);

    const custOps = [];
    const featOps = [];
    for (const c of customersMissingOrg) {
      const org = assignments.get(c.customerId);
      if (!org) continue;
      custOps.push({
        updateOne: {
          filter: { customerId: c.customerId },
          update: { $set: { stateId: org.stateId, branchId: org.branchId } }
        }
      });
      featOps.push({
        updateOne: {
          filter: { customerId: c.customerId },
          update: { $set: { stateId: org.stateId, branchId: org.branchId } }
        }
      });
    }

    if (custOps.length > 0) await Customer.bulkWrite(custOps);
    if (featOps.length > 0) await CustomerFeatures.bulkWrite(featOps);
    console.log(`✅ Backfilled organizational hierarchy on ${custOps.length} customers & feature records.`);
  } else {
    // Also ensure CustomerFeatures without stateId/branchId get synced from Customer
    const featsMissing = await CustomerFeatures.find({
      $or: [{ stateId: { $exists: false } }, { branchId: { $exists: false } }, { stateId: null }, { branchId: null }]
    }).select("customerId");

    if (featsMissing.length > 0) {
      const custs = await Customer.find({
        customerId: { $in: featsMissing.map((f) => f.customerId) }
      }).select("customerId stateId branchId");
      const ops = custs
        .filter((c) => c.stateId && c.branchId)
        .map((c) => ({
          updateOne: {
            filter: { customerId: c.customerId },
            update: { $set: { stateId: c.stateId, branchId: c.branchId } }
          }
        }));
      if (ops.length > 0) await CustomerFeatures.bulkWrite(ops);
      console.log(`✅ Synced organizational hierarchy on ${ops.length} feature records.`);
    } else {
      console.log("✅ All Customer and CustomerFeatures records already have organizational assignments.");
    }
  }

  // Ensure existing users have hierarchyLevel
  await User.updateMany(
    { hierarchyLevel: { $exists: false } },
    { $set: { hierarchyLevel: "NATIONAL" } }
  );

  await mongoose.disconnect();
  console.log("🎉 Migration complete.");
}

migrateHierarchy().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
