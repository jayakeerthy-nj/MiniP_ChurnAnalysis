import { query } from "../config/db.js";

interface AuditParams {
  userId: string;
  userName: string;
  role: string;
  action:
    | "LOGIN"
    | "LOGOUT"
    | "FAILED_LOGIN"
    | "CUSTOMER_VIEW"
    | "PREDICTION_GENERATED"
    | "REPORT_EXPORTED"
    | "DATA_UPLOADED"
    | "MODEL_TRAINED"
    | "USER_CREATED"
    | "PERMISSION_CHANGED";
  resource?: string;
  success?: boolean;
  metadata?: Record<string, any>;
}

export const logAudit = async (params: AuditParams): Promise<void> => {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, user_name, role, action, resource, success, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        params.userId,
        params.userName,
        params.role,
        params.action,
        params.resource || null,
        params.success !== undefined ? params.success : true,
        JSON.stringify(params.metadata || {})
      ]
    );
  } catch (err) {
    console.error("Audit log error:", err);
  }
};
