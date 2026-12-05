import { Router } from "express";
import multer from "multer";
import { adminController } from "../controllers/adminController.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const adminRouter = Router();

adminRouter.use(authenticate);
adminRouter.use(requireRole(["ADMIN"]));

const datasetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isCsv = file.mimetype === "text/csv" || file.originalname.toLowerCase().endsWith(".csv");
    if (isCsv) cb(null, true);
    else cb(new Error("Only CSV files are accepted"));
  }
});

adminRouter.get("/users", asyncHandler(adminController.getUsers));
adminRouter.post("/users", asyncHandler(adminController.createUser));
adminRouter.get("/audit", asyncHandler(adminController.getAuditLogs));
adminRouter.get("/models", asyncHandler(adminController.getModelMonitoring));
adminRouter.post(
  "/upload-dataset",
  (req, res, next) => {
    datasetUpload.single("dataset")(req, res, (err) => {
      if (err) {
        res.status(400).json({ success: false, error: err.message || "Invalid file upload" });
        return;
      }
      next();
    });
  },
  asyncHandler(adminController.uploadDatasetCsv)
);
