"""
Scores data/customerFeatures.json using the trained BankShield-Hybrid ML ensemble
and K-Means clustering artifacts so every customer record in MongoDB has genuine
ML-calculated churnProbability, predictedRiskLevel, and cluster.
"""
import json
import os
import sys
import joblib
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app.features.feature_pipeline import FeaturePipeline

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get("DATA_DIR", os.path.join(ROOT_DIR, "data"))
ARTIFACTS_DIR = os.environ.get("ARTIFACTS_DIR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts"))


def score_dataset():
    feat_path = os.path.join(DATA_DIR, "customerFeatures.json")
    with open(feat_path, "r") as f:
        records = json.load(f)

    print(f"Loaded {len(records)} customer feature records from {feat_path}")
    df_raw = pd.DataFrame(records)

    with open(os.path.join(ARTIFACTS_DIR, "features.json"), "r") as f:
        feature_cols = json.load(f)
    with open(os.path.join(ARTIFACTS_DIR, "risk_thresholds.json"), "r") as f:
        thresholds = json.load(f)

    t_low_med = thresholds.get("LOW_MEDIUM", 0.30)
    t_med_high = thresholds.get("MEDIUM_HIGH", 0.60)
    t_high_crit = thresholds.get("HIGH_CRITICAL", 0.80)

    pipeline = FeaturePipeline(include_derived=len(feature_cols) > 29)
    X_df = pipeline.extract_features(df_raw.copy())[feature_cols]

    # Load BankShield-Hybrid ensemble
    ens_dir = os.path.join(ARTIFACTS_DIR, "ensemble")
    xgb_m = joblib.load(os.path.join(ens_dir, "xgboost.joblib"))
    cat_m = joblib.load(os.path.join(ens_dir, "catboost.joblib"))
    lgb_m = joblib.load(os.path.join(ens_dir, "lightgbm.joblib"))
    calibrator = joblib.load(os.path.join(ens_dir, "calibrator.joblib"))

    base_preds = np.column_stack([
        xgb_m.predict_proba(X_df)[:, 1],
        cat_m.predict_proba(X_df)[:, 1],
        lgb_m.predict_proba(X_df)[:, 1],
    ])
    probs = calibrator.predict_proba(base_preds)[:, 1]

    # Load K-Means clustering
    cluster_cols = [
        "currentBalance", "transactionsPerMonth", "engagementScore",
        "numberOfProducts", "complaintCount", "digitalUsagePercentage",
        "income", "tenureMonths"
    ]
    cluster_scaler = joblib.load(os.path.join(ARTIFACTS_DIR, "cluster_scaler.joblib"))
    kmeans = joblib.load(os.path.join(ARTIFACTS_DIR, "kmeans_model.joblib"))
    X_cluster = cluster_scaler.transform(df_raw[cluster_cols].astype(float))
    clusters = kmeans.predict(X_cluster)

    risk_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    rev_at_risk = 0.0

    for idx, rec in enumerate(records):
        p = round(float(probs[idx]), 4)
        if p >= t_high_crit:
            lvl = "CRITICAL"
        elif p >= t_med_high:
            lvl = "HIGH"
        elif p >= t_low_med:
            lvl = "MEDIUM"
        else:
            lvl = "LOW"

        rec["predictedChurnProb"] = p
        rec["predictedRiskLevel"] = lvl
        rec["cluster"] = int(clusters[idx])

        risk_counts[lvl] += 1
        if lvl in ("HIGH", "CRITICAL"):
            rev_at_risk += float(rec.get("currentBalance", 0) or 0)

    with open(feat_path, "w") as f:
        json.dump(records, f, separators=(",", ":"))

    print(f"ML Scoring Complete -> Risk distribution: {risk_counts}")
    print(f"ML-Calculated Revenue at Risk (HIGH + CRITICAL): ₹{rev_at_risk:,.2f} (₹{rev_at_risk/1e7:.2f} Cr)")


if __name__ == "__main__":
    score_dataset()
