import mongoose, { Document, Schema } from "mongoose";

export interface IState extends Document {
  stateId: string;
  stateName: string;
  stateCode: string;
  region: "North" | "South" | "East" | "West" | "Central";
  country: string;
  createdAt: Date;
}

const StateSchema = new Schema<IState>({
  stateId: { type: String, required: true, unique: true, index: true },
  stateName: { type: String, required: true, index: true },
  stateCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
  region: { type: String, enum: ["North", "South", "East", "West", "Central"], required: true, index: true },
  country: { type: String, default: "India" },
  createdAt: { type: Date, default: Date.now }
});

export const State = mongoose.model<IState>("State", StateSchema);
