import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { connectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { Customer } from "../models/Customer.js";
import { Account } from "../models/Account.js";
import { Transaction } from "../models/Transaction.js";
import { Complaint } from "../models/Complaint.js";
import { DigitalInteraction } from "../models/DigitalInteraction.js";
import { CustomerFeatures } from "../models/CustomerFeatures.js";
import { Segment } from "../models/Segment.js";
import { ModelVersion } from "../models/ModelVersion.js";
import { AuditLog } from "../models/AuditLog.js";
import { State } from "../models/State.js";
import { Branch } from "../models/Branch.js";
import { STATES_SEED, buildBranchesSeed, assignCustomersToHierarchy } from "./organizationData.js";

const ROOT_DIR = fs.existsSync(path.resolve(process.cwd(), "data"))
  ? process.cwd()
  : path.resolve(process.cwd(), "..");
const DATA_DIR = process.env.DATA_DIR || path.resolve(ROOT_DIR, "data");
const ARTIFACTS_DIR = process.env.ARTIFACTS_DIR || path.resolve(ROOT_DIR, "ml-service/artifacts");

async function seedDatabase() {
  console.log("🌱 Starting database seeding process...");
  await connectDB();

  // Clear existing collections
  console.log("Clearing existing collections...");
  await Promise.all([
    User.deleteMany({}),
    State.deleteMany({}),
    Branch.deleteMany({}),
    Customer.deleteMany({}),
    Account.deleteMany({}),
    Transaction.deleteMany({}),
    Complaint.deleteMany({}),
    DigitalInteraction.deleteMany({}),
    CustomerFeatures.deleteMany({}),
    Segment.deleteMany({}),
    ModelVersion.deleteMany({}),
    AuditLog.deleteMany({})
  ]);

  // 0. Seed Organizational Hierarchy (5 States, 100 Branches)
  console.log("Seeding Organizational Hierarchy (5 States, 100 Branches)...");
  await State.insertMany(STATES_SEED);
  const branchesSeed = buildBranchesSeed();
  await Branch.insertMany(branchesSeed.map(({ churnWeight, ...b }) => b));
  console.log(`✅ Seeded ${STATES_SEED.length} states and ${branchesSeed.length} branches`);

  // 1. Seed Hierarchy-Aware RBAC Users
  console.log("Seeding Hierarchy-Aware RBAC Users...");
  const salt = await bcrypt.genSalt(10);
  const users = [
    {
      userId: "USR-001",
      name: "Arjun Kapoor",
      email: "admin@bank.com",
      passwordHash: await bcrypt.hash("Admin@123", salt),
      role: "ADMIN",
      hierarchyLevel: "NATIONAL",
      stateId: null,
      branchId: null,
      assignedPermissions: ["ALL"],
      title: "National Administrator & Chief Risk Officer",
      branch: "National Headquarters"
    },
    {
      userId: "USR-002",
      name: "Neha Sen",
      email: "analyst@bank.com",
      passwordHash: await bcrypt.hash("Analyst@123", salt),
      role: "ANALYST",
      hierarchyLevel: "NATIONAL",
      stateId: null,
      branchId: null,
      assignedPermissions: ["ANALYTICS", "SIMULATOR", "REPORTS"],
      title: "Senior National Risk Analyst",
      branch: "National HQ Intelligence Unit"
    },
    {
      userId: "USR-003",
      name: "Vikram Malhotra",
      email: "manager@bank.com",
      passwordHash: await bcrypt.hash("Manager@123", salt),
      role: "MANAGER",
      hierarchyLevel: "BRANCH",
      stateId: "ST-MH",
      branchId: "BR-MH-001",
      assignedPermissions: ["BRANCH_DASHBOARD", "CUSTOMERS", "RECOMMENDATIONS", "REPORTS"],
      title: "Mumbai Branch Manager",
      branch: "Fort Horniman Circle Branch"
    },
    {
      userId: "USR-004",
      name: "Kavya Murthy",
      email: "ka.manager@bank.com",
      passwordHash: await bcrypt.hash("State@123", salt),
      role: "MANAGER",
      hierarchyLevel: "STATE",
      stateId: "ST-KA",
      branchId: null,
      assignedPermissions: ["STATE_DASHBOARD", "BRANCHES", "CUSTOMERS", "RECOMMENDATIONS", "REPORTS"],
      title: "Karnataka State Manager",
      branch: "Karnataka Regional HQ"
    },
    {
      userId: "USR-005",
      name: "Aditi Deshmukh",
      email: "mh.manager@bank.com",
      passwordHash: await bcrypt.hash("State@123", salt),
      role: "MANAGER",
      hierarchyLevel: "STATE",
      stateId: "ST-MH",
      branchId: null,
      assignedPermissions: ["STATE_DASHBOARD", "BRANCHES", "CUSTOMERS", "RECOMMENDATIONS", "REPORTS"],
      title: "Maharashtra State Manager",
      branch: "Maharashtra Regional HQ"
    },
    {
      userId: "USR-006",
      name: "Rohan Kulkarni",
      email: "blr.manager@bank.com",
      passwordHash: await bcrypt.hash("Branch@123", salt),
      role: "MANAGER",
      hierarchyLevel: "BRANCH",
      stateId: "ST-KA",
      branchId: "BR-KA-001",
      assignedPermissions: ["BRANCH_DASHBOARD", "CUSTOMERS", "RECOMMENDATIONS", "REPORTS"],
      title: "Bengaluru Branch Manager",
      branch: "Indiranagar 100ft Rd Branch"
    },
    {
      userId: "USR-007",
      name: "Sameer Gokhale",
      email: "bom.manager@bank.com",
      passwordHash: await bcrypt.hash("Branch@123", salt),
      role: "MANAGER",
      hierarchyLevel: "BRANCH",
      stateId: "ST-MH",
      branchId: "BR-MH-002",
      assignedPermissions: ["BRANCH_DASHBOARD", "CUSTOMERS", "RECOMMENDATIONS", "REPORTS"],
      title: "Mumbai BKC Branch Manager",
      branch: "Bandra Kurla Complex Branch"
    }
  ];
  await User.insertMany(users);
  console.log(`✅ Seeded ${users.length} hierarchy-aware RBAC users`);

  // Pre-load CustomerFeatures to build churnMap for realistic branch assignment
  let featData: any[] = [];
  const churnMap = new Map<string, boolean>();
  if (fs.existsSync(path.join(DATA_DIR, "customerFeatures.json"))) {
    featData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "customerFeatures.json"), "utf8"));
    for (const f of featData) {
      churnMap.set(f.customerId, f.churn === 1 || f.predictedRiskLevel === "CRITICAL");
    }
  }

  let assignments = new Map<string, { stateId: string; branchId: string }>();

  // 2. Load and seed Customer records with organizational ownership
  if (fs.existsSync(path.join(DATA_DIR, "customers.json"))) {
    const custData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "customers.json"), "utf8"));
    const needsAssignment = custData.some((c: any) => !c.stateId || !c.branchId);
    if (needsAssignment) {
      assignments = assignCustomersToHierarchy(custData, branchesSeed, churnMap);
    }
    const enrichedCustomers = custData.map((c: any) => {
      const org = c.stateId && c.branchId ? { stateId: c.stateId, branchId: c.branchId } : assignments.get(c.customerId);
      if (org) assignments.set(c.customerId, org);
      return {
        ...c,
        stateId: org?.stateId || "ST-KA",
        branchId: org?.branchId || "BR-KA-001"
      };
    });
    const chunkSize = 5000;
    for (let i = 0; i < enrichedCustomers.length; i += chunkSize) {
      await Customer.insertMany(enrichedCustomers.slice(i, i + chunkSize));
    }
    console.log(`✅ Seeded ${enrichedCustomers.length} customers across ${branchesSeed.length} branches`);
  }

  // 3. Accounts
  if (fs.existsSync(path.join(DATA_DIR, "accounts.json"))) {
    const accData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "accounts.json"), "utf8"));
    const chunkSize = 5000;
    for (let i = 0; i < accData.length; i += chunkSize) {
      await Account.insertMany(accData.slice(i, i + chunkSize));
    }
    console.log(`✅ Seeded ${accData.length} accounts`);
  }

  // 4. Complaints
  if (fs.existsSync(path.join(DATA_DIR, "complaints.json"))) {
    const compData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "complaints.json"), "utf8"));
    await Complaint.insertMany(compData);
    console.log(`✅ Seeded ${compData.length} complaints`);
  }

  // 5. Digital Interactions (batch insert)
  if (fs.existsSync(path.join(DATA_DIR, "digitalInteractions.json"))) {
    const digData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "digitalInteractions.json"), "utf8"));
    await DigitalInteraction.insertMany(digData);
    console.log(`✅ Seeded ${digData.length} digital interactions`);
  }

  // 6. Transactions (batch insert in chunks of 10,000)
  if (fs.existsSync(path.join(DATA_DIR, "transactions.json"))) {
    const txData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "transactions.json"), "utf8"));
    const chunkSize = 10000;
    for (let i = 0; i < txData.length; i += chunkSize) {
      await Transaction.insertMany(txData.slice(i, i + chunkSize));
    }
    console.log(`✅ Seeded ${txData.length} transactions`);
  }

  // 7. Customer Features (enriched with stateId & branchId, chunked for 25k+ scale)
  if (featData.length > 0) {
    const enrichedFeatures = featData.map((f: any) => {
      const org = f.stateId && f.branchId ? { stateId: f.stateId, branchId: f.branchId } : assignments.get(f.customerId);
      return {
        ...f,
        stateId: org?.stateId || "ST-KA",
        branchId: org?.branchId || "BR-KA-001"
      };
    });
    const chunkSize = 5000;
    for (let i = 0; i < enrichedFeatures.length; i += chunkSize) {
      await CustomerFeatures.insertMany(enrichedFeatures.slice(i, i + chunkSize));
    }
    console.log(`✅ Seeded ${enrichedFeatures.length} customer feature records`);
  }

  // 8. Segments
  if (fs.existsSync(path.join(ARTIFACTS_DIR, "segments.json"))) {
    const segData = JSON.parse(fs.readFileSync(path.join(ARTIFACTS_DIR, "segments.json"), "utf8"));
    await Segment.insertMany(segData);
    console.log(`✅ Seeded ${segData.length} customer segments`);
  }

  // 9. Model Version
  if (fs.existsSync(path.join(ARTIFACTS_DIR, "metrics.json"))) {
    const mData = JSON.parse(fs.readFileSync(path.join(ARTIFACTS_DIR, "metrics.json"), "utf8"));
    await ModelVersion.create({
      modelVersion: mData.modelVersion,
      currentModel: mData.currentModel,
      trainingTimestamp: new Date(mData.trainingTimestamp),
      datasetSize: mData.datasetSize,
      featuresCount: mData.featuresCount,
      evaluationMetrics: mData.evaluationMetrics,
      featureImportance: mData.featureImportance,
      silhouetteScore: mData.silhouetteScore
    });
    console.log(`✅ Seeded ModelVersion (${mData.modelVersion})`);
  }

  // 10. Audit logs
  await AuditLog.insertMany([
    {
      userId: "USR-001",
      userName: "Arjun Kapoor",
      role: "ADMIN",
      action: "MODEL_TRAINED",
      resource: "xgb-v1.4",
      timestamp: new Date(Date.now() - 3600000),
      success: true,
      metadata: { datasetSize: 1200, rocAuc: 0.9984 }
    },
    {
      userId: "USR-001",
      userName: "Arjun Kapoor",
      role: "ADMIN",
      action: "DATA_UPLOADED",
      resource: "seed_retail_portfolio.csv",
      timestamp: new Date(Date.now() - 7200000),
      success: true,
      metadata: { totalRecords: 1200 }
    }
  ]);
  console.log("✅ Seeded initial audit logs");

  console.log("🎉 Seeding completed successfully!");
  process.exit(0);
}

seedDatabase().catch((err) => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});
