import mongoose, { Document, Schema } from "mongoose";

export interface IBranch extends Document {
  branchId: string;
  branchName: string;
  branchCode: string;
  stateId: string;
  city: string;
  address: string;
  managerName: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: Date;
}

const BranchSchema = new Schema<IBranch>({
  branchId: { type: String, required: true, unique: true, index: true },
  branchName: { type: String, required: true, index: true },
  branchCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
  stateId: { type: String, required: true, index: true },
  city: { type: String, required: true, index: true },
  address: { type: String, required: true },
  managerName: { type: String, required: true },
  status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", index: true },
  createdAt: { type: Date, default: Date.now }
});

BranchSchema.index({ stateId: 1, city: 1 });
BranchSchema.index({ stateId: 1, status: 1 });

export const Branch = mongoose.model<IBranch>("Branch", BranchSchema);
