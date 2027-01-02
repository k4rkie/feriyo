import { rateLimit } from "express-rate-limit";

const rateLimitResponse = {
  success: false,
  message: "Too many requests, please try again later",
  data: null,
  error: null,
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: rateLimitResponse,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: rateLimitResponse,
});

export { apiLimiter, authLimiter };
