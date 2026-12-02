import mongoose, { Document, Schema } from "mongoose";

export type HierarchyLevel = "NATIONAL" | "STATE" | "BRANCH";
export type UserRole = "ADMIN" | "ANALYST" | "MANAGER";

export interface IUser extends Document {
  userId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  hierarchyLevel: HierarchyLevel;
  stateId?: string | null;
  branchId?: string | null;
  assignedPermissions: string[];
  title?: string;
  branch?: string;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  userId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["ADMIN", "ANALYST", "MANAGER"], default: "ANALYST" },
  hierarchyLevel: { type: String, enum: ["NATIONAL", "STATE", "BRANCH"], default: "NATIONAL", index: true },
  stateId: { type: String, default: null, index: true },
  branchId: { type: String, default: null, index: true },
  assignedPermissions: { type: [String], default: [] },
  title: { type: String },
  branch: { type: String },
  createdAt: { type: Date, default: Date.now }
});

export const User = mongoose.model<IUser>("User", UserSchema);
