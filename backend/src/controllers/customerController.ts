import { Request, Response } from "express";
import { Customer } from "../models/Customer.js";
import { CustomerFeatures } from "../models/CustomerFeatures.js";
import { Account } from "../models/Account.js";
import { Transaction } from "../models/Transaction.js";
import { Complaint } from "../models/Complaint.js";
import { DigitalInteraction } from "../models/DigitalInteraction.js";
import { mlClientService } from "../services/mlClientService.js";
import { geminiService } from "../services/geminiService.js";
import { logAudit } from "../middleware/audit.js";
import { resolveScopedFilter, canAccessCustomer } from "../middleware/hierarchy.js";

export const customerController = {
  async getCustomers(req: Request, res: Response): Promise<void> {
    const parsedPage = parseInt(String(req.query.page || "1"), 10);
    const parsedLimit = parseInt(String(req.query.limit || "15"), 10);
    const page = Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage);
    const limit = Math.max(1, Math.min(100, Number.isNaN(parsedLimit) ? 15 : parsedLimit));
    const skip = (page - 1) * limit;

    const { search, risk, segment, city, stateId, branchId, minBalance, maxBalance, minEngagement, maxEngagement, sortBy, sortOrder } = req.query;

    const scoped = await resolveScopedFilter(
      req.orgScope!,
      stateId as string | undefined,
      branchId as string | undefined
    );
    if (!scoped.allowed) {
      res.status(403).json({ success: false, error: scoped.error });
      return;
    }

    const matchStage: Record<string, any> = { ...scoped.filter };

    if (risk && risk !== "ALL") {
      matchStage["features.predictedRiskLevel"] = risk;
    }
    if (segment !== undefined && segment !== "" && segment !== "ALL") {
      const segNum = parseInt(String(segment), 10);
      if (!Number.isNaN(segNum)) {
        matchStage["features.cluster"] = segNum;
      }
    }
    if (city && city !== "ALL") {
      matchStage.city = city;
    }
    const minBalNum = minBalance !== undefined && minBalance !== "" ? Number(minBalance) : NaN;
    const maxBalNum = maxBalance !== undefined && maxBalance !== "" ? Number(maxBalance) : NaN;
    if (Number.isFinite(minBalNum) || Number.isFinite(maxBalNum)) {
      matchStage["features.currentBalance"] = {};
      if (Number.isFinite(minBalNum)) matchStage["features.currentBalance"].$gte = minBalNum;
      if (Number.isFinite(maxBalNum)) matchStage["features.currentBalance"].$lte = maxBalNum;
    }
    const minEngNum = minEngagement !== undefined && minEngagement !== "" ? Number(minEngagement) : NaN;
    const maxEngNum = maxEngagement !== undefined && maxEngagement !== "" ? Number(maxEngagement) : NaN;
    if (Number.isFinite(minEngNum) || Number.isFinite(maxEngNum)) {
      matchStage["features.engagementScore"] = {};
      if (Number.isFinite(minEngNum)) matchStage["features.engagementScore"].$gte = minEngNum;
      if (Number.isFinite(maxEngNum)) matchStage["features.engagementScore"].$lte = maxEngNum;
    }

    if (search) {
      const s = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (s) {
        matchStage.$or = [
          { customerId: { $regex: s, $options: "i" } },
          { name: { $regex: s, $options: "i" } },
          { city: { $regex: s, $options: "i" } }
        ];
      }
    }

    const ALLOWED_SORT_FIELDS = new Set([
      "customerId",
      "name",
      "age",
      "city",
      "income",
      "creditScore",
      "tenureMonths",
      "features.currentBalance",
      "features.numberOfProducts",
      "features.transactionsPerMonth",
      "features.engagementScore",
      "features.predictedChurnProb"
    ]);
    const requestedSort = String(sortBy || "");
    const sortField = ALLOWED_SORT_FIELDS.has(requestedSort) ? requestedSort : "features.predictedChurnProb";
    const sortDir = sortOrder === "asc" ? 1 : -1;

    const pipeline: any[] = [
      {
        $lookup: {
          from: "customerfeatures",
          localField: "customerId",
          foreignField: "customerId",
          as: "features"
        }
      },
      { $unwind: { path: "$features", preserveNullAndEmptyArrays: true } },
      { $match: matchStage },
      {
        $facet: {
          data: [
            { $sort: { [sortField]: sortDir } },
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                customerId: 1,
                name: 1,
                age: 1,
                city: 1,
                income: 1,
                creditScore: 1,
                tenureMonths: 1,
                accountStatus: 1,
                stateId: 1,
                branchId: 1,
                currentBalance: "$features.currentBalance",
                numberOfProducts: "$features.numberOfProducts",
                transactionsPerMonth: "$features.transactionsPerMonth",
                engagementScore: "$features.engagementScore",
                engagementCategory: "$features.engagementCategory",
                predictedChurnProb: "$features.predictedChurnProb",
                predictedRiskLevel: "$features.predictedRiskLevel",
                cluster: "$features.cluster",
                unresolvedComplaints: "$features.unresolvedComplaints"
              }
            }
          ],
          totalCount: [{ $count: "count" }]
        }
      }
    ];

    const result = await Customer.aggregate(pipeline);
    const customers = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    res.json({
      success: true,
      customers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  },

  async getCustomer360(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const customer = await Customer.findOne({ customerId: id });
    if (!customer) {
      res.status(404).json({ success: false, error: "Customer not found" });
      return;
    }
    if (!canAccessCustomer(req.orgScope!, customer)) {
      res.status(403).json({ success: false, error: "Forbidden: Customer belongs to a branch outside your organizational scope." });
      return;
    }

    const [features, accounts, transactions, complaints, digitalInteractions] = await Promise.all([
      CustomerFeatures.findOne({ customerId: id }),
      Account.find({ customerId: id }),
      Transaction.find({ customerId: id }).sort({ date: -1 }).limit(30),
      Complaint.find({ customerId: id }).sort({ createdAt: -1 }),
      DigitalInteraction.find({ customerId: id }).sort({ date: -1 }).limit(40)
    ]);

    const modelId = (req.query.modelId || req.query.model) as string | undefined;
    let combinedModels: string[] | undefined = undefined;
    if (req.query.combinedModels) {
      combinedModels = Array.isArray(req.query.combinedModels)
        ? (req.query.combinedModels as string[])
        : String(req.query.combinedModels).split(",").map(s => s.trim()).filter(Boolean);
    }

    // Live or cached ML Prediction
    let prediction = null;
    if (features) {
      try {
        prediction = await mlClientService.predictChurn(features.toObject(), modelId, combinedModels);
      } catch (err: any) {
        console.warn("Prediction error in getCustomer360, falling back to default:", err.message);
        prediction = await mlClientService.predictChurn(features.toObject());
      }
    }

    // Behavioral timeline (aggregate 6 months anchored to latest customer activity)
    const timeline = [];
    const latestDates = [
      transactions[0]?.date ? new Date(transactions[0].date).getTime() : 0,
      digitalInteractions[0]?.date ? new Date(digitalInteractions[0].date).getTime() : 0,
      complaints[0]?.createdAt ? new Date(complaints[0].createdAt).getTime() : 0
    ].filter((ts) => Number.isFinite(ts) && ts > 0);
    const now = latestDates.length > 0 ? new Date(Math.max(...latestDates)) : new Date();
    for (let m = 5; m >= 0; m--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - m + 1, 0);
      const monthName = monthStart.toLocaleString("default", { month: "short" });

      const txsInMonth = transactions.filter(
        (t) => new Date(t.date) >= monthStart && new Date(t.date) <= monthEnd
      );
      const txCount = txsInMonth.length;
      const txVol = txsInMonth.reduce((sum, t) => sum + t.amount, 0);

      const digInMonth = digitalInteractions.filter(
        (d) => new Date(d.date) >= monthStart && new Date(d.date) <= monthEnd
      );
      const digCount = digInMonth.length;

      const compInMonth = complaints.filter(
        (c) => new Date(c.createdAt) >= monthStart && new Date(c.createdAt) <= monthEnd
      );

      timeline.push({
        month: monthName,
        transactionCount: txCount,
        transactionVolume: Math.round(txVol),
        digitalLogins: digCount,
        complaints: compInMonth.length
      });
    }

    // Merge features into customer object so all attributes are present
    const customerObj = customer.toObject();
    const featuresObj = features ? features.toObject() : {};
    const mergedCustomer = {
      ...customerObj,
      ...featuresObj
    };

    // Construct riskDrivers from prediction if present
    const riskDrivers = prediction?.topRiskFactors
      ? [
          ...(prediction.topRiskFactors || []).map((f: any) => ({
            featureName: f.label || f.feature,
            impact: f.shapValue || 0.25
          })),
          ...(prediction.protectiveFactors || []).map((f: any) => ({
            featureName: f.label || f.feature,
            impact: f.shapValue || -0.2
          }))
        ]
      : [];

    if (req.user) {
      await logAudit({
        userId: req.user.userId,
        userName: req.user.name,
        role: req.user.role,
        action: "CUSTOMER_VIEW",
        resource: customer.customerId,
        metadata: { customerName: customer.name }
      });
    }

    res.json({
      success: true,
      customer: mergedCustomer,
      features,
      accounts,
      transactions,
      complaints,
      prediction,
      predictions: prediction, // Alias for frontend compatibility
      riskDrivers,
      timeline
    });
  },

  async getCustomerAiSummary(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const customer = await Customer.findOne({ customerId: id });
    if (!customer) {
      res.status(404).json({ success: false, error: "Customer not found" });
      return;
    }
    if (!canAccessCustomer(req.orgScope!, customer)) {
      res.status(403).json({ success: false, error: "Forbidden: Customer belongs to a branch outside your organizational scope." });
      return;
    }

    const features = await CustomerFeatures.findOne({ customerId: id });
    const prediction = features ? await mlClientService.predictChurn(features.toObject()) : null;

    const summary = await geminiService.generateCustomerInsight(
      customer.toObject(),
      features ? features.toObject() : {},
      prediction || { churnProbability: 0.2, riskLevel: "LOW" }
    );

    res.json({ success: true, summary });
  },

  async predictCustomerLive(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const { modelId, combinedModels } = req.body;
    const customer = await Customer.findOne({ customerId: id }).select("customerId stateId branchId");
    if (!customer) {
      res.status(404).json({ success: false, error: "Customer not found" });
      return;
    }
    if (!canAccessCustomer(req.orgScope!, customer)) {
      res.status(403).json({ success: false, error: "Forbidden: Customer belongs to a branch outside your organizational scope." });
      return;
    }
    const features = await CustomerFeatures.findOne({ customerId: id });
    if (!features) {
      res.status(404).json({ success: false, error: "Customer features not found" });
      return;
    }

    try {
      const prediction = await mlClientService.predictChurn(features.toObject(), modelId, combinedModels);
      const riskDrivers = prediction?.topRiskFactors
        ? [
            ...(prediction.topRiskFactors || []).map((f: any) => ({
              featureName: f.label || f.feature,
              impact: f.shapValue || 0.25
            })),
            ...(prediction.protectiveFactors || []).map((f: any) => ({
              featureName: f.label || f.feature,
              impact: f.shapValue || -0.2
            }))
          ]
        : [];

      res.json({ success: true, prediction, riskDrivers });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  },

};
