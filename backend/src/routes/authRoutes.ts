import { Router } from "express";
import { authController } from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const authRouter = Router();

authRouter.post("/login", asyncHandler(authController.login));
authRouter.get("/me", authenticate, asyncHandler(authController.me));
authRouter.post("/refresh", asyncHandler(authController.refreshToken));
authRouter.post("/logout", authenticate, asyncHandler(authController.logout));
