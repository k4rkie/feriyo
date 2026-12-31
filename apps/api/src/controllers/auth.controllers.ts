import { Request, Response } from "express";
import {
  signUpUserSchema,
  loginUserSchema,
  verifyEmailSchema,
  resendEmailSchema,
} from "@feriyo/shared";
import {
  signUpUser,
  loginUser,
  getUserInfo,
  verifyEmail,
  resendEmail,
} from "../services/auth.services.js";
import jwt, { JwtPayload } from "jsonwebtoken";
import { generateAccessToken } from "../utils/jwt.js";
import { sendUserEmail } from "../utils/email.js";

const signupController = async (req: Request, res: Response) => {
  const result = signUpUserSchema.safeParse(req.body);

  if (!result.success) {
    const { fieldErrors } = result.error.flatten();
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      data: null,
      error: fieldErrors,
    });
  }

  try {
    const { otpCode, newUser } = await signUpUser(result.data);
    await sendUserEmail({ to: newUser.email, purpose: "signup", code: otpCode });
    return res.status(201).json({
      success: true,
      message: "Account created. Check your email for verification",
      data: { user: newUser },
      error: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const isEmailError = message.includes("email already exists");
    const isUsernameError = message.includes("Username already taken");
    const dbCode =
      (error as { code?: string }).code ??
      (error as { cause?: { code?: string } }).cause?.code;

    if (dbCode === "23505") {
      return res.status(409).json({
        success: false,
        message: "Registration failed",
        data: null,
        error: {
          email: ["Email or username already exists"],
        },
      });
    }

    if (isEmailError || isUsernameError) {
      return res.status(409).json({
        success: false,
        message: "Registration failed",
        data: null,
        error: {
          ...(isEmailError && {
            email: ["User with that email already exists"],
          }),
          ...(isUsernameError && { username: ["Username is already taken"] }),
        },
      });
    }
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      data: null,
      error: null,
    });
  }
};

const loginController = async (req: Request, res: Response) => {
  const result = loginUserSchema.safeParse(req.body);

  if (!result.success) {
    const { fieldErrors } = result.error.flatten();
    return res.status(400).json({
      success: false,
      message: null,
      data: null,
      error: fieldErrors,
    });
  }
  try {
    const { loggedInUser, accessToken, refreshToken } = await loginUser(
      result.data,
    );
    res.cookie("refreshToken", refreshToken, {
      path: "/api/auth",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 4 * 7 * 24 * 60 * 60 * 1000,
    });
    return res.status(200).json({
      success: true,
      message: "User logged in successfully",
      data: { user: loggedInUser, accessToken },
      error: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const isEmailErrorOrPasswordError = message.includes(
      "Invalid email or password",
    );

    if (message.includes("Email not verified")) {
      return res.status(403).json({
        success: false,
        message: "Email not verified",
        data: null,
        error: {
          root: ["Please verify your email before logging in"],
        },
      });
    }

    if (isEmailErrorOrPasswordError) {
      return res.status(401).json({
        success: false,
        message: "Login failed",
        data: null,
        error: {
          root: ["Invalid email or password"],
        },
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
      data: null,
      error: null,
    });
  }
};

const verifyEmailContorller = async (req: Request, res: Response) => {
  const result = verifyEmailSchema.safeParse(req.body);

  if (!result.success) {
    const { fieldErrors } = result.error.flatten();
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      data: null,
      error: fieldErrors,
    });
  }

  try {
    const { verifiedUser, accessToken, refreshToken } = await verifyEmail(
      result.data.email,
      result.data.code,
    );

    res.cookie("refreshToken", refreshToken, {
      path: "/api/auth",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 4 * 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      data: { user: verifiedUser, accessToken },
      error: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const isClientError =
      message.includes("verification code") ||
      message.includes("Too many attempts");

    if (isClientError) {
      return res.status(400).json({
        success: false,
        message: "Verification failed",
        data: null,
        error: { root: [message] },
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
      data: null,
      error: null,
    });
  }
};

const resendOtpController = async (req: Request, res: Response) => {
  const result = resendEmailSchema.safeParse(req.body);

  if (!result.success) {
    const { fieldErrors } = result.error.flatten();
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      data: null,
      error: fieldErrors,
    });
  }

  try {
    await resendEmail(result.data.email);

    return res.status(200).json({
      success: true,
      message: "Verification code sent",
      data: null,
      error: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("Please wait")) {
      return res.status(429).json({
        success: false,
        message,
        data: null,
        error: null,
      });
    }

    if (message.includes("User not found") || message.includes("already verified")) {
      return res.status(400).json({
        success: false,
        message,
        data: null,
        error: null,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
      data: null,
      error: null,
    });
  }
};

const refreshController = async (req: Request, res: Response) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      message: "No refresh token found",
      data: null,
      error: null,
    });
  }

  try {
    const decodedPayload = jwt.verify(
      refreshToken,
      process.env.REFRESH_TOKEN_SECRET!,
    ) as JwtPayload;

    const userId = decodedPayload.sub;

    if (!userId) {
      return res.status(403).json({ message: "Invalid token payload" });
    }

    const accessToken = generateAccessToken(userId);

    const user = await getUserInfo(userId);

    return res.status(200).json({
      success: true,
      message: "Access Token refreshed",
      data: {
        user,
        accessToken,
      },
      error: null,
    });
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: "Session expired or invalid",
      data: null,
      error: error instanceof Error ? error.message : "Invalid token",
    });
  }
};

const logoutController = (req: Request, res: Response) => {
  res.clearCookie("refreshToken", {
    path: "/api/auth",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
    data: null,
    error: null,
  });
};

export {
  signupController,
  verifyEmailContorller,
  resendOtpController,
  loginController,
  refreshController,
  logoutController,
};
