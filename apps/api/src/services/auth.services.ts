import { db } from "../db/db.js";
import { randomInt } from "node:crypto";
import { usersTable, emailOptsTable } from "../db/schema.js";
import type { signupDataInput, loginDataInput } from "@feriyo/shared";
import bcrypt from "bcrypt";
import { and, eq, or, sql } from "drizzle-orm";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt.js";
import { sendUserEmail } from "../utils/email.js";

const signUpUser = async (signUpData: signupDataInput) => {
  const { username, email, password } = signUpData;

  const [existingUser] = await db
    .select()
    .from(usersTable)
    .where(or(eq(usersTable.email, email), eq(usersTable.username, username)))
    .limit(1);

  if (existingUser) {
    const errMessage =
      existingUser.email === email
        ? "User with that email already exists"
        : "Username already taken";
    throw new Error(errMessage);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const [newUser] = await db
    .insert(usersTable)
    .values({
      username: username,
      email: email,
      passwordHash: passwordHash,
    })
    .returning({
      userId: usersTable.userId,
      username: usersTable.username,
      email: usersTable.email,
      isVerified: usersTable.isVerified,
      avatarUrl: usersTable.avatarUrl,
    });

  const otpCode = randomInt(100000, 1_000_000).toString();
  const otpCodeHash = await bcrypt.hash(otpCode, 12);

  await db.insert(emailOptsTable).values({
    email: newUser.email,
    codeHash: otpCodeHash,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    purpose: "signup",
  });

  return { otpCode, newUser };
};

const loginUser = async (loginData: loginDataInput) => {
  const { email, password } = loginData;
  const [existingUser] = await db
    .select({
      userId: usersTable.userId,
      username: usersTable.username,
      email: usersTable.email,
      avatarUrl: usersTable.avatarUrl,
      passwordHash: usersTable.passwordHash,
      isVerified: usersTable.isVerified,
    })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  if (!existingUser) {
    throw new Error("Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    existingUser.passwordHash,
  );

  if (!isPasswordValid) {
    throw new Error("Invalid email or password");
  }

  if (!existingUser.isVerified) {
    throw new Error("Email not verified");
  }

  const loggedInUser = {
    userId: existingUser.userId,
    username: existingUser.username,
    email: existingUser.email,
    avatarUrl: existingUser.avatarUrl,
  };

  const accessToken = generateAccessToken(existingUser.userId);
  const refreshToken = generateRefreshToken(existingUser.userId);

  return { loggedInUser, accessToken, refreshToken };
};

const getUserInfo = async (userId: string) => {
  const [user] = await db
    .select({
      userId: usersTable.userId,
      username: usersTable.username,
      email: usersTable.email,
      avatarUrl: usersTable.avatarUrl,
    })
    .from(usersTable)
    .where(eq(usersTable.userId, userId))
    .limit(1);
  return user;
};

const verifyEmail = async (
  email: string,
  code: string,
  purpose: string = "signup",
) => {
  const [otp] = await db
    .select()
    .from(emailOptsTable)
    .where(
      and(eq(emailOptsTable.email, email), eq(emailOptsTable.purpose, purpose)),
    )
    .limit(1);

  if (!otp || otp.consumedAt || otp.expiresAt <= new Date()) {
    throw new Error("Invalid or expired verification code");
  }

  if (otp.attempts >= 5) {
    throw new Error("Too many attempts. Please request a new code");
  }

  const isCodeValid = await bcrypt.compare(code, otp.codeHash);

  if (!isCodeValid) {
    await db
      .update(emailOptsTable)
      .set({ attempts: sql`${emailOptsTable.attempts} + 1` })
      .where(eq(emailOptsTable.id, otp.id));
    throw new Error("Invalid verification code");
  }

  const [consumedOtp] = await db
    .update(emailOptsTable)
    .set({
      consumedAt: new Date(),
      attempts: sql`${emailOptsTable.attempts} + 1`,
    })
    .where(
      and(
        eq(emailOptsTable.id, otp.id),
        sql`${emailOptsTable.consumedAt} IS NULL`,
      ),
    )
    .returning({ id: emailOptsTable.id });

  if (!consumedOtp) {
    throw new Error("Invalid or expired verification code");
  }

  const [verifiedUser] = await db
    .update(usersTable)
    .set({ isVerified: true })
    .where(eq(usersTable.email, email))
    .returning({
      userId: usersTable.userId,
      username: usersTable.username,
      email: usersTable.email,
      avatarUrl: usersTable.avatarUrl,
    });

  if (!verifiedUser) {
    throw new Error("User not found");
  }

  const accessToken = generateAccessToken(verifiedUser.userId);
  const refreshToken = generateRefreshToken(verifiedUser.userId);

  return { verifiedUser, accessToken, refreshToken };
};

const resendEmail = async (
  email: string,
  purpose: "signup" | "login" = "signup",
) => {
  const [existingOtp] = await db
    .select()
    .from(emailOptsTable)
    .where(eq(emailOptsTable.email, email))
    .limit(1);

  if (existingOtp && Date.now() - existingOtp.createdAt.getTime() < 60 * 1000) {
    throw new Error("Please wait a minute before requesting another code");
  }

  const [existingUser] = await db
    .select({
      isVerified: usersTable.isVerified,
    })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);

  if (!existingUser) {
    throw new Error("User not found");
  }

  if (existingUser.isVerified) {
    throw new Error("Email is already verified");
  }

  const otpCode = randomInt(100000, 1_000_000).toString();
  const otpCodeHash = await bcrypt.hash(otpCode, 12);
  const now = new Date();

  await db
    .insert(emailOptsTable)
    .values({
      email,
      codeHash: otpCodeHash,
      purpose,
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: emailOptsTable.email,
      set: {
        codeHash: otpCodeHash,
        purpose,
        attempts: 0,
        consumedAt: null,
        createdAt: now,
        expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      },
    });

  await sendUserEmail({ to: email, purpose, code: otpCode });
};

export { signUpUser, loginUser, getUserInfo, verifyEmail, resendEmail };
