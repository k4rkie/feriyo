import { randomUUID } from "crypto";
import { Request, Response, NextFunction } from "express";

const logger = (req: Request, res: Response, next: NextFunction) => {
  if (req.path === "/health") return next();

  const start = Date.now();
  const requestId = randomUUID();
  res.set("X-Request-Id", requestId);
  res.locals.requestId = requestId;

  res.on("finish", () => {
    const duration = Date.now() - start;
    const timestamp = new Date().toISOString();
    const userId = req.user?.userId ?? "-";

    const logLine = `[${timestamp}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms ip=${req.ip} user=${userId} reqId=${requestId}`;

    if (res.statusCode >= 500) console.error(logLine);
    else if (res.statusCode >= 400) console.warn(logLine);
    else console.log(logLine);
  });

  next();
};

export default logger;
