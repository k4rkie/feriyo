import express, { Router } from "express";
import {
  signupController,
  loginController,
  refreshController,
  logoutController,
  verifyEmailContorller,
  resendOtpController,
} from "../controllers/auth.controllers.js";
import { authLimiter } from "../middlewares/ratelimiter.js";

const authRouter = Router();

authRouter.post("/signup", authLimiter, express.json(), signupController);
authRouter.post(
  "/verify-email",
  authLimiter,
  express.json(),
  verifyEmailContorller,
);
authRouter.post(
  "/resend-otp",
  authLimiter,
  express.json(),
  resendOtpController,
);
authRouter.post("/login", authLimiter, express.json(), loginController);
authRouter.post("/logout", express.json(), logoutController);
authRouter.get("/refresh", express.json(), refreshController);

export default authRouter;
