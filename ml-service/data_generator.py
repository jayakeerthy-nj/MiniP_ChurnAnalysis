import json
import os
import random
import numpy as np
import pandas as pd
from datetime import datetime, timedelta

STATES_CONFIG = [
    {
        "stateId": "ST-KA",
        "stateName": "Karnataka",
        "stateCode": "KA",
        "region": "South",
        "cities": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi"],
    },
    {
        "stateId": "ST-MH",
        "stateName": "Maharashtra",
        "stateCode": "MH",
        "region": "West",
        "cities": ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane"],
    },
    {
        "stateId": "ST-TN",
        "stateName": "Tamil Nadu",
        "stateCode": "TN",
        "region": "South",
        "cities": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
    },
    {
        "stateId": "ST-TS",
        "stateName": "Telangana",
        "stateCode": "TS",
        "region": "South",
        "cities": ["Hyderabad", "Secunderabad", "Warangal", "Nizamabad", "Karimnagar"],
    },
    {
        "stateId": "ST-DL",
        "stateName": "Delhi",
        "stateCode": "DL",
        "region": "North",
        "cities": ["New Delhi", "Delhi", "Dwarka", "Rohini", "Saket"],
    },
]


def _build_branches():
    branches = []
    for st in STATES_CONFIG:
        for i in range(1, 21):
            num = f"{i:03d}"
            city = st["cities"][(i - 1) % len(st["cities"])]
            branches.append({
                "branchId": f"BR-{st['stateCode']}-{num}",
                "branchCode": f"{st['stateCode']}{num}",
                "stateId": st["stateId"],
                "stateName": st["stateName"],
                "region": st["region"],
                "city": city,
            })
    return branches


def generate_synthetic_bank_data(num_customers=25000, seed=42):
    random.seed(seed)
    np.random.seed(seed)

    branches_catalog = _build_branches()

    occupations = [
        "Salaried Professional", "Software Engineer", "Business Owner",
        "Consultant", "Doctor", "Teacher", "Retailer", "Freelancer",
        "Retired", "Student", "Homemaker", "Government Employee"
    ]
    genders = ["Male", "Female", "Other"]
    first_names_m = [
        "Arjun", "Rahul", "Aditya", "Vikram", "Rohan", "Siddharth", "Karan",
        "Nikhil", "Amit", "Suresh", "Gaurav", "Deepak", "Manish", "Rajesh",
        "Vivek", "Pranav", "Karthik", "Aravind", "Srinivas", "Mayank"
    ]
    first_names_f = [
        "Priya", "Ananya", "Sneha", "Sunita", "Pooja", "Meera", "Neha",
        "Divya", "Kavita", "Ritu", "Shreya", "Aditi", "Tanvi", "Swati",
        "Isha", "Kavya", "Lakshmi", "Anusha", "Sravani", "Nandini"
    ]
    last_names = [
        "Sharma", "Verma", "Patel", "Kapoor", "Iyer", "Reddy", "Nair", "Mehta",
        "Singh", "Das", "Joshi", "Bose", "Choudhury", "Gupta", "Rao",
        "Kulkarni", "Deshmukh", "Subramanian", "Malhotra", "Gokhale"
    ]

    account_types = ["SAVINGS", "CURRENT", "SALARY", "FD"]
    tx_types = ["UPI", "ATM", "POS", "NEFT", "RTGS", "IMPS", "Card"]
    tx_channels = ["Mobile", "Web", "ATM", "Branch"]
    tx_categories = ["Shopping", "Groceries", "Utility Bills", "Direct Transfer", "Mutual Funds", "Salary Credit", "Dining", "Travel"]
    complaint_cats = ["Transaction Failure", "Unauthorized Charge", "Card Blocked", "NetBanking Issue", "Fee Dispute", "Delayed Refund"]
    severities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    digital_features = ["Dashboard", "Fund Transfer", "Card Services", "Bill Pay", "Statements", "Investment Portal"]

    base_date = datetime(2026, 9, 1)

    customers = []
    accounts = []
    transactions = []
    complaints = []
    digital_interactions = []
    customer_features_list = []

    for i in range(1, num_customers + 1):
        cid = f"CUST-{1000 + i}"
        branch_info = random.choice(branches_catalog)

        gender = random.choices(genders, weights=[0.49, 0.49, 0.02])[0]
        fname = random.choice(first_names_m if gender == "Male" else first_names_f)
        lname = random.choice(last_names)
        name = f"{fname} {lname}"

        # Neutral, broad random distributions across all customer types
        age = int(np.clip(np.random.normal(40.0, 13.0), 18, 85))
        income = int(np.clip(np.random.lognormal(11.6, 0.8), 25000, 3500000))
        occupation = random.choice(occupations)
        city = branch_info["city"]
        credit_score = int(np.clip(np.random.normal(660, 105), 350, 850))
        tenure_months = int(np.random.randint(1, 121))

        # Neutral product holdings
        has_credit_card = random.random() < 0.55
        has_loan = random.random() < 0.35
        has_investment = random.random() < 0.40
        has_insurance = random.random() < 0.35
        num_products = random.choices([1, 2, 3, 4], weights=[0.35, 0.35, 0.20, 0.10])[0]

        # Neutral behavioral inclination
        digital_inclination = float(np.clip(np.random.beta(2.5, 2.5), 0.02, 0.98))
        complaint_tendency = float(np.clip(np.random.beta(1.4, 5.0), 0.0, 1.0))

        # Latent risk propensity (neutral baseline ~18-20% churn)
        risk_latent = 0.22
        if tenure_months < 18:
            risk_latent += 0.14
        elif tenure_months > 60:
            risk_latent -= 0.10
        if credit_score < 520:
            risk_latent += 0.18
        elif credit_score > 750:
            risk_latent -= 0.10
        if digital_inclination < 0.25:
            risk_latent += 0.15
        elif digital_inclination > 0.75:
            risk_latent -= 0.12
        if complaint_tendency > 0.35:
            risk_latent += 0.20
        if num_products == 1:
            risk_latent += 0.08
        elif num_products >= 3:
            risk_latent -= 0.06

        predicted_prob = float(round(np.clip(risk_latent + np.random.normal(0, 0.14), 0.02, 0.98), 4))
        if predicted_prob >= 0.80:
            risk_level = "CRITICAL"
        elif predicted_prob >= 0.60:
            risk_level = "HIGH"
        elif predicted_prob >= 0.30:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        churn_label = 1 if random.random() < (predicted_prob * 0.55) else 0
        if churn_label == 1:
            account_status = "CHURNED"
        elif digital_inclination < 0.15 and random.random() < 0.35:
            account_status = "DORMANT"
        else:
            account_status = "ACTIVE"

        created_at = base_date - timedelta(days=tenure_months * 30)

        customers.append({
            "customerId": cid,
            "name": name,
            "age": age,
            "gender": gender,
            "income": income,
            "occupation": occupation,
            "city": city,
            "stateId": branch_info["stateId"],
            "branchId": branch_info["branchId"],
            "creditScore": credit_score,
            "tenureMonths": tenure_months,
            "accountStatus": account_status,
            "createdAt": created_at.isoformat(),
            "updatedAt": base_date.isoformat(),
        })

        # Balance & Account
        if random.random() < 0.18:
            base_balance = 0.0
        else:
            base_balance = float(round(np.clip(np.random.lognormal(11.3, 0.9), 2000, 1500000), 2))

        acc_type = "SALARY" if occupation in ["Salaried Professional", "Software Engineer", "Government Employee"] else random.choice(account_types)
        accounts.append({
            "accountId": f"ACC-{20000 + i}",
            "customerId": cid,
            "accountType": acc_type,
            "balance": base_balance,
            "openedAt": created_at.isoformat(),
            "status": "DORMANT" if account_status != "ACTIVE" else "ACTIVE",
            "branch": branch_info["branchId"],
        })

        curr_bal = base_balance
        base_monthly_tx = max(0, int(np.random.poisson(14 * max(0.15, 1 - risk_latent * 0.45))))
        if base_balance == 0.0:
            avg_bal = 0.0
            min_bal = 0.0
            max_bal = float(round(random.uniform(0.0, 5000.0), 2)) if random.random() < 0.2 else 0.0
            bal_volatility = 0.0
            tx_per_month = float(round(random.uniform(0.0, 2.5), 1))
            days_since_last_tx = int(np.clip(35 + risk_latent * 70 + np.random.normal(0, 25), 7, 180))
            monthly_active_days = random.randint(0, 4)
            tx_growth_rate = float(round(np.clip(np.random.normal(-0.25, 0.2), -0.9, 0.2), 3))
            avg_tx_val = 0.0
            monthly_tx_val = 0.0
        else:
            avg_bal = float(round(base_balance * random.uniform(0.85, 1.15), 2))
            min_bal = float(round(base_balance * random.uniform(0.40, 0.90), 2))
            max_bal = float(round(base_balance * random.uniform(1.05, 1.40), 2))
            bal_volatility = float(round(np.clip(random.uniform(0.05, 0.35), 0.01, 0.50), 3))
            tx_per_month = float(round(max(0.5, base_monthly_tx + np.random.normal(0, 2)), 1))
            days_since_last_tx = int(np.clip(5 + risk_latent * 45 + np.random.normal(0, 15), 1, 120))
            monthly_active_days = int(np.clip(tx_per_month * random.uniform(0.7, 1.2), 0, 30))
            tx_growth_rate = float(round(np.clip(np.random.normal(0.05 - risk_latent * 0.4, 0.18), -0.90, 0.45), 3))
            avg_tx_val = float(round(random.uniform(600.0, 12000.0), 2))
            monthly_tx_val = float(round(avg_tx_val * tx_per_month, 2))

        comp_count = 0
        comp_last_90 = 0
        unresolved_comp = 0
        avg_res_time = 0.0
        if complaint_tendency > 0.35:
            comp_count = random.choices([1, 2, 3], weights=[0.6, 0.3, 0.1])[0]
            comp_last_90 = random.randint(0, comp_count)
            if random.random() < risk_latent * 0.75:
                unresolved_comp = random.randint(1, comp_count)
                avg_res_time = float(round(random.uniform(36.0, 144.0), 1))
            else:
                avg_res_time = float(round(random.uniform(6.0, 48.0), 1))

            if len(complaints) < 3000:
                comp_date = base_date - timedelta(days=random.randint(1, 90))
                complaints.append({
                    "complaintId": f"CMP-{50000 + len(complaints) + 1}",
                    "customerId": cid,
                    "category": random.choice(complaint_cats),
                    "severity": random.choice(severities),
                    "status": "OPEN" if unresolved_comp > 0 else "RESOLVED",
                    "resolutionTime": avg_res_time,
                    "createdAt": comp_date.isoformat(),
                })

        digital_usage_pct = float(round(digital_inclination * 100.0, 1))
        mobile_login_freq = float(round(digital_inclination * 15.0, 1))
        web_login_freq = float(round(digital_inclination * 8.0, 1))
        avg_digital_session = float(round(random.uniform(90.0, 480.0), 1))

        score_tx = min(25.0, (tx_per_month / 20.0) * 25.0)
        score_digital = (digital_usage_pct / 100.0) * 25.0
        score_products = (num_products / 4.0) * 20.0
        score_recency = max(0.0, 20.0 - (days_since_last_tx / 60.0) * 20.0)
        penalty_complaints = min(10.0, unresolved_comp * 5.0 + (comp_last_90 * 2.0))
        engagement_score = float(round(np.clip(score_tx + score_digital + score_products + score_recency - penalty_complaints, 0.0, 100.0), 1))

        if engagement_score >= 80:
            engagement_cat = "Highly Engaged"
        elif engagement_score >= 60:
            engagement_cat = "Engaged"
        elif engagement_score >= 40:
            engagement_cat = "At Risk"
        else:
            engagement_cat = "Dormant"

        cluster_id = int(
            0 if (base_balance > 350000 and engagement_score >= 60)
            else 1 if engagement_score < 35
            else 2 if digital_usage_pct >= 70
            else 3 if unresolved_comp > 0
            else 4
        )

        # Sample lightweight transactions & digital logs within <400MB cloud budget
        if len(transactions) < 15000 and i % 2 == 0:
            tx_date = base_date - timedelta(days=random.randint(1, 180))
            tx_cat = random.choice(tx_categories)
            transactions.append({
                "transactionId": f"TXN-{100000 + len(transactions) + 1}",
                "customerId": cid,
                "amount": float(round(random.uniform(250.0, 18000.0), 2)),
                "transactionType": random.choice(tx_types),
                "channel": random.choice(tx_channels),
                "category": tx_cat,
                "merchant": f"{tx_cat} Merchant",
                "date": tx_date.isoformat(),
            })

        if len(digital_interactions) < 10000 and i % 3 == 0:
            dig_date = base_date - timedelta(days=random.randint(1, 90))
            digital_interactions.append({
                "interactionId": f"DIG-{200000 + len(digital_interactions) + 1}",
                "customerId": cid,
                "platform": "Mobile" if random.random() < 0.7 else "Web",
                "loginCount": max(1, int(mobile_login_freq + web_login_freq)),
                "featureUsed": random.choice(digital_features),
                "sessionDuration": int(avg_digital_session),
                "date": dig_date.isoformat(),
            })

        customer_features_list.append({
            "customerId": cid,
            "stateId": branch_info["stateId"],
            "branchId": branch_info["branchId"],
            "currentBalance": curr_bal,
            "averageBalance": avg_bal,
            "minimumBalance": min_bal,
            "maximumBalance": max_bal,
            "balanceVolatility": bal_volatility,
            "averageTransactionValue": avg_tx_val,
            "monthlyTransactionValue": monthly_tx_val,
            "transactionsPerMonth": tx_per_month,
            "daysSinceLastTransaction": days_since_last_tx,
            "monthlyActiveDays": monthly_active_days,
            "transactionGrowthRate": tx_growth_rate,
            "engagementScore": engagement_score,
            "engagementCategory": engagement_cat,
            "scoreBreakdown": {
                "transactionFrequency": round(score_tx, 1),
                "digitalUsage": round(score_digital, 1),
                "productUsage": round(score_products, 1),
                "recency": round(score_recency, 1),
                "servicePenalty": round(penalty_complaints, 1),
            },
            "numberOfProducts": num_products,
            "hasCreditCard": int(has_credit_card),
            "hasLoan": int(has_loan),
            "hasInvestment": int(has_investment),
            "hasInsurance": int(has_insurance),
            "complaintCount": comp_count,
            "complaintsLast90Days": comp_last_90,
            "unresolvedComplaints": unresolved_comp,
            "averageResolutionTime": avg_res_time,
            "digitalUsagePercentage": digital_usage_pct,
            "mobileLoginFrequency": mobile_login_freq,
            "webLoginFrequency": web_login_freq,
            "digitalSessionDuration": avg_digital_session,
            "age": age,
            "income": income,
            "creditScore": credit_score,
            "tenureMonths": tenure_months,
            "churn": churn_label,
            "predictedChurnProb": predicted_prob,
            "predictedRiskLevel": risk_level,
            "cluster": cluster_id,
        })

    return {
        "customers": customers,
        "accounts": accounts,
        "transactions": transactions,
        "complaints": complaints,
        "digitalInteractions": digital_interactions,
        "customerFeatures": customer_features_list,
    }


if __name__ == "__main__":
    print("Generating neutral 25,000-account hierarchical banking dataset...")
    data = generate_synthetic_bank_data(num_customers=25000, seed=42)

    data_dir = os.environ.get("DATA_DIR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data"))
    os.makedirs(data_dir, exist_ok=True)

    for key, items in data.items():
        filepath = os.path.join(data_dir, f"{key}.json")
        with open(filepath, "w") as f:
            json.dump(items, f, separators=(",", ":"))
        size_mb = os.path.getsize(filepath) / (1024 * 1024)
        print(f"Saved {len(items)} records to {filepath} ({size_mb:.2f} MB)")

    df_features = pd.DataFrame(data["customerFeatures"])
    csv_path = os.path.join(data_dir, "customer_features.csv")
    df_features.to_csv(csv_path, index=False)
    print(f"Saved ML feature matrix ({df_features.shape}) to {csv_path} ({os.path.getsize(csv_path)/(1024*1024):.2f} MB)")
    print(f"Churn distribution: {df_features['churn'].value_counts().to_dict()}")
    print(f"State distribution: {df_features['stateId'].value_counts().to_dict()}")

    try:
        from score_dataset import score_dataset
        score_dataset()
    except Exception as exc:
        print(f"Note: ML artifact scoring skipped ({exc})")
