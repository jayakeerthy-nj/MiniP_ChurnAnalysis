import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB, pool } from "../config/db.js";
import { STATES_SEED, buildBranchesSeed, assignCustomersToHierarchy } from "./organizationData.js";

const ROOT_DIR = fs.existsSync(path.resolve(process.cwd(), "data"))
  ? process.cwd()
  : path.resolve(process.cwd(), "..");
const DATA_DIR = process.env.DATA_DIR || path.resolve(ROOT_DIR, "data");
const ARTIFACTS_DIR = process.env.ARTIFACTS_DIR || path.resolve(ROOT_DIR, "ml-service/artifacts");

async function seedDatabase() {
  console.log("🌱 Starting PostgreSQL database seeding process...");
  await connectDB();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    console.log("Clearing existing tables...");
    await client.query(`
      TRUNCATE TABLE
        audit_logs,
        predictions,
        digital_interactions,
        complaints,
        transactions,
        accounts,
        customer_features,
        customers,
        users,
        branches,
        states,
        segments,
        model_versions
      RESTART IDENTITY CASCADE
    `);

    // 0. Seed States & Branches
    console.log("Seeding Organizational Hierarchy (5 States, 100 Branches)...");
    await client.query(
      `INSERT INTO states (state_id, state_name, state_code, region, country)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])`,
      [
        STATES_SEED.map((s) => s.stateId),
        STATES_SEED.map((s) => s.stateName),
        STATES_SEED.map((s) => s.stateCode),
        STATES_SEED.map((s) => s.region),
        STATES_SEED.map((s) => s.country || "India")
      ]
    );

    const branchesSeed = buildBranchesSeed();
    await client.query(
      `INSERT INTO branches (branch_id, branch_name, branch_code, state_id, city, address, manager_name, status)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::text[])`,
      [
        branchesSeed.map((b) => b.branchId),
        branchesSeed.map((b) => b.branchName),
        branchesSeed.map((b) => b.branchCode),
        branchesSeed.map((b) => b.stateId),
        branchesSeed.map((b) => b.city),
        branchesSeed.map((b) => b.address),
        branchesSeed.map((b) => b.managerName),
        branchesSeed.map((b) => b.status)
      ]
    );
    console.log(`✅ Seeded ${STATES_SEED.length} states and ${branchesSeed.length} branches`);

    // 1. Seed Users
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

    for (const u of users) {
      await client.query(
        `INSERT INTO users (user_id, name, email, password_hash, role, hierarchy_level, state_id, branch_id, assigned_permissions, title, branch)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [u.userId, u.name, u.email, u.passwordHash, u.role, u.hierarchyLevel, u.stateId, u.branchId, u.assignedPermissions, u.title, u.branch]
      );
    }
    console.log(`✅ Seeded ${users.length} hierarchy-aware RBAC users`);

    // Pre-load CustomerFeatures to build churnMap
    let featData: any[] = [];
    const churnMap = new Map<string, boolean>();
    if (fs.existsSync(path.join(DATA_DIR, "customerFeatures.json"))) {
      featData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "customerFeatures.json"), "utf8"));
      for (const f of featData) {
        churnMap.set(f.customerId, f.churn === 1 || f.predictedRiskLevel === "CRITICAL");
      }
    }

    let assignments = new Map<string, { stateId: string; branchId: string }>();

    // 2. Customers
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
        const chunk = enrichedCustomers.slice(i, i + chunkSize);
        await client.query(
          `INSERT INTO customers (customer_id, name, age, gender, income, occupation, city, credit_score, tenure_months, account_status, state_id, branch_id, created_at, updated_at)
           SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[], $4::text[], $5::float8[], $6::text[], $7::text[], $8::int[], $9::int[], $10::text[], $11::text[], $12::text[], $13::timestamptz[], $14::timestamptz[])`,
          [
            chunk.map((c: any) => c.customerId),
            chunk.map((c: any) => c.name),
            chunk.map((c: any) => Number(c.age)),
            chunk.map((c: any) => c.gender || "Other"),
            chunk.map((c: any) => Number(c.income || 0)),
            chunk.map((c: any) => c.occupation || "Salaried"),
            chunk.map((c: any) => c.city || "Bengaluru"),
            chunk.map((c: any) => Number(c.creditScore || 700)),
            chunk.map((c: any) => Number(c.tenureMonths || 12)),
            chunk.map((c: any) => c.accountStatus || "ACTIVE"),
            chunk.map((c: any) => c.stateId),
            chunk.map((c: any) => c.branchId),
            chunk.map((c: any) => c.createdAt ? new Date(c.createdAt) : new Date()),
            chunk.map((c: any) => c.updatedAt ? new Date(c.updatedAt) : new Date())
          ]
        );
      }
      console.log(`✅ Seeded ${enrichedCustomers.length} customers across ${branchesSeed.length} branches`);
    }

    // 3. Accounts
    if (fs.existsSync(path.join(DATA_DIR, "accounts.json"))) {
      const accData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "accounts.json"), "utf8"));
      const chunkSize = 5000;
      for (let i = 0; i < accData.length; i += chunkSize) {
        const chunk = accData.slice(i, i + chunkSize);
        await client.query(
          `INSERT INTO accounts (account_id, customer_id, account_type, balance, opened_at, status, branch)
           SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::float8[], $5::timestamptz[], $6::text[], $7::text[])`,
          [
            chunk.map((a: any) => a.accountId),
            chunk.map((a: any) => a.customerId),
            chunk.map((a: any) => a.accountType),
            chunk.map((a: any) => Number(a.balance || 0)),
            chunk.map((a: any) => new Date(a.openedAt)),
            chunk.map((a: any) => a.status || "ACTIVE"),
            chunk.map((a: any) => a.branch || "Headquarters")
          ]
        );
      }
      console.log(`✅ Seeded ${accData.length} accounts`);
    }

    // 4. Complaints
    if (fs.existsSync(path.join(DATA_DIR, "complaints.json"))) {
      const compData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "complaints.json"), "utf8"));
      const chunkSize = 5000;
      for (let i = 0; i < compData.length; i += chunkSize) {
        const chunk = compData.slice(i, i + chunkSize);
        await client.query(
          `INSERT INTO complaints (complaint_id, customer_id, category, severity, status, created_at, resolved_at, resolution_time)
           SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::timestamptz[], $7::timestamptz[], $8::float8[])`,
          [
            chunk.map((c: any) => c.complaintId),
            chunk.map((c: any) => c.customerId),
            chunk.map((c: any) => c.category),
            chunk.map((c: any) => c.severity),
            chunk.map((c: any) => c.status),
            chunk.map((c: any) => new Date(c.createdAt)),
            chunk.map((c: any) => (c.resolvedAt ? new Date(c.resolvedAt) : null)),
            chunk.map((c: any) => (c.resolutionTime !== undefined && c.resolutionTime !== null ? Number(c.resolutionTime) : null))
          ]
        );
      }
      console.log(`✅ Seeded ${compData.length} complaints`);
    }

    // 5. Digital Interactions
    if (fs.existsSync(path.join(DATA_DIR, "digitalInteractions.json"))) {
      const digData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "digitalInteractions.json"), "utf8"));
      const chunkSize = 5000;
      for (let i = 0; i < digData.length; i += chunkSize) {
        const chunk = digData.slice(i, i + chunkSize);
        await client.query(
          `INSERT INTO digital_interactions (interaction_id, customer_id, date, platform, login_count, session_duration, feature_used)
           SELECT * FROM UNNEST($1::text[], $2::text[], $3::timestamptz[], $4::text[], $5::int[], $6::float8[], $7::text[])`,
          [
            chunk.map((d: any) => d.interactionId),
            chunk.map((d: any) => d.customerId),
            chunk.map((d: any) => new Date(d.date)),
            chunk.map((d: any) => d.platform),
            chunk.map((d: any) => Number(d.loginCount || 1)),
            chunk.map((d: any) => Number(d.sessionDuration || 0)),
            chunk.map((d: any) => d.featureUsed || "Dashboard")
          ]
        );
      }
      console.log(`✅ Seeded ${digData.length} digital interactions`);
    }

    // 6. Transactions
    if (fs.existsSync(path.join(DATA_DIR, "transactions.json"))) {
      const txData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "transactions.json"), "utf8"));
      const chunkSize = 10000;
      for (let i = 0; i < txData.length; i += chunkSize) {
        const chunk = txData.slice(i, i + chunkSize);
        await client.query(
          `INSERT INTO transactions (transaction_id, customer_id, date, amount, transaction_type, channel, category, merchant)
           SELECT * FROM UNNEST($1::text[], $2::text[], $3::timestamptz[], $4::float8[], $5::text[], $6::text[], $7::text[], $8::text[])`,
          [
            chunk.map((t: any) => t.transactionId),
            chunk.map((t: any) => t.customerId),
            chunk.map((t: any) => new Date(t.date)),
            chunk.map((t: any) => Number(t.amount)),
            chunk.map((t: any) => t.transactionType),
            chunk.map((t: any) => t.channel),
            chunk.map((t: any) => t.category),
            chunk.map((t: any) => t.merchant)
          ]
        );
      }
      console.log(`✅ Seeded ${txData.length} transactions`);
    }

    // 7. Customer Features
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
        const chunk = enrichedFeatures.slice(i, i + chunkSize);
        await client.query(
          `INSERT INTO customer_features (
             customer_id, current_balance, average_balance, minimum_balance, maximum_balance,
             balance_volatility, average_transaction_value, monthly_transaction_value, transactions_per_month,
             days_since_last_transaction, monthly_active_days, transaction_growth_rate, engagement_score,
             engagement_category, score_breakdown, number_of_products, has_credit_card, has_loan,
             has_investment, has_insurance, complaint_count, complaints_last_90_days, unresolved_complaints,
             average_resolution_time, digital_usage_percentage, mobile_login_frequency, web_login_frequency,
             digital_session_duration, age, income, credit_score, tenure_months, churn,
             predicted_churn_prob, predicted_risk_level, cluster, state_id, branch_id
           )
           SELECT * FROM UNNEST(
             $1::text[], $2::float8[], $3::float8[], $4::float8[], $5::float8[],
             $6::float8[], $7::float8[], $8::float8[], $9::float8[],
             $10::int[], $11::int[], $12::float8[], $13::float8[],
             $14::text[], $15::jsonb[], $16::int[], $17::boolean[], $18::boolean[],
             $19::boolean[], $20::boolean[], $21::int[], $22::int[], $23::int[],
             $24::float8[], $25::float8[], $26::float8[], $27::float8[],
             $28::float8[], $29::int[], $30::float8[], $31::int[], $32::int[], $33::int[],
             $34::float8[], $35::text[], $36::int[], $37::text[], $38::text[]
           )`,
          [
            chunk.map((f: any) => f.customerId),
            chunk.map((f: any) => Number(f.currentBalance || 0)),
            chunk.map((f: any) => Number(f.averageBalance || 0)),
            chunk.map((f: any) => Number(f.minimumBalance || 0)),
            chunk.map((f: any) => Number(f.maximumBalance || 0)),
            chunk.map((f: any) => Number(f.balanceVolatility || 0)),
            chunk.map((f: any) => Number(f.averageTransactionValue || 0)),
            chunk.map((f: any) => Number(f.monthlyTransactionValue || 0)),
            chunk.map((f: any) => Number(f.transactionsPerMonth || 0)),
            chunk.map((f: any) => Math.round(Number(f.daysSinceLastTransaction || 0))),
            chunk.map((f: any) => Math.round(Number(f.monthlyActiveDays || 0))),
            chunk.map((f: any) => Number(f.transactionGrowthRate || 0)),
            chunk.map((f: any) => Number(f.engagementScore || 0)),
            chunk.map((f: any) => f.engagementCategory || "Medium"),
            chunk.map((f: any) => JSON.stringify(f.scoreBreakdown || {})),
            chunk.map((f: any) => Math.round(Number(f.numberOfProducts || 1))),
            chunk.map((f: any) => Boolean(f.hasCreditCard)),
            chunk.map((f: any) => Boolean(f.hasLoan)),
            chunk.map((f: any) => Boolean(f.hasInvestment)),
            chunk.map((f: any) => Boolean(f.hasInsurance)),
            chunk.map((f: any) => Math.round(Number(f.complaintCount || 0))),
            chunk.map((f: any) => Math.round(Number(f.complaintsLast90Days || 0))),
            chunk.map((f: any) => Math.round(Number(f.unresolvedComplaints || 0))),
            chunk.map((f: any) => Number(f.averageResolutionTime || 0)),
            chunk.map((f: any) => Number(f.digitalUsagePercentage || 0)),
            chunk.map((f: any) => Number(f.mobileLoginFrequency || 0)),
            chunk.map((f: any) => Number(f.webLoginFrequency || 0)),
            chunk.map((f: any) => Number(f.digitalSessionDuration || 0)),
            chunk.map((f: any) => Math.round(Number(f.age || 30))),
            chunk.map((f: any) => Number(f.income || 0)),
            chunk.map((f: any) => Math.round(Number(f.creditScore || 700))),
            chunk.map((f: any) => Math.round(Number(f.tenureMonths || 12))),
            chunk.map((f: any) => Math.round(Number(f.churn || 0))),
            chunk.map((f: any) => (f.predictedChurnProb !== undefined && f.predictedChurnProb !== null ? Number(f.predictedChurnProb) : null)),
            chunk.map((f: any) => f.predictedRiskLevel || null),
            chunk.map((f: any) => (f.cluster !== undefined && f.cluster !== null ? Math.round(Number(f.cluster)) : null)),
            chunk.map((f: any) => f.stateId),
            chunk.map((f: any) => f.branchId)
          ]
        );
      }
      console.log(`✅ Seeded ${enrichedFeatures.length} customer feature records`);
    }

    // 8. Segments
    if (fs.existsSync(path.join(ARTIFACTS_DIR, "segments.json"))) {
      const segData = JSON.parse(fs.readFileSync(path.join(ARTIFACTS_DIR, "segments.json"), "utf8"));
      for (const s of segData) {
        await client.query(
          `INSERT INTO segments (cluster_id, label, color, description, size, percentage, avg_balance, avg_engagement, churn_rate, avg_complaints, digital_usage, avg_products, avg_income, avg_tenure_months)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            s.clusterId, s.label, s.color, s.description, s.size, s.percentage,
            s.avgBalance, s.avgEngagement, s.churnRate, s.avgComplaints,
            s.digitalUsage, s.avgProducts, s.avgIncome, s.avgTenureMonths
          ]
        );
      }
      console.log(`✅ Seeded ${segData.length} customer segments`);
    }

    // 9. Model Version
    if (fs.existsSync(path.join(ARTIFACTS_DIR, "metrics.json"))) {
      const mData = JSON.parse(fs.readFileSync(path.join(ARTIFACTS_DIR, "metrics.json"), "utf8"));
      await client.query(
        `INSERT INTO model_versions (model_version, current_model, training_timestamp, dataset_size, features_count, evaluation_metrics, feature_importance, silhouette_score)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)`,
        [
          mData.modelVersion,
          mData.currentModel,
          new Date(mData.trainingTimestamp),
          mData.datasetSize,
          mData.featuresCount,
          JSON.stringify(mData.evaluationMetrics || {}),
          JSON.stringify(mData.featureImportance || []),
          mData.silhouetteScore
        ]
      );
      console.log(`✅ Seeded ModelVersion (${mData.modelVersion})`);
    }

    // 10. Audit logs
    await client.query(
      `INSERT INTO audit_logs (user_id, user_name, role, action, resource, timestamp, success, metadata)
       VALUES
         ('USR-001', 'Arjun Kapoor', 'ADMIN', 'MODEL_TRAINED', 'bankshield-hybrid-v1', $1, true, $2::jsonb),
         ('USR-001', 'Arjun Kapoor', 'ADMIN', 'DATA_UPLOADED', 'seed_retail_portfolio.csv', $3, true, $4::jsonb)`,
      [
        new Date(Date.now() - 3600000),
        JSON.stringify({ datasetSize: featData.length || 25000, rocAuc: 0.998 }),
        new Date(Date.now() - 7200000),
        JSON.stringify({ totalRecords: featData.length || 25000 })
      ]
    );
    console.log("✅ Seeded initial audit logs");

    await client.query("COMMIT");
    console.log("🎉 PostgreSQL seeding completed successfully!");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await disconnectDB();
  }
}

seedDatabase().catch((err) => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});
