import "dotenv/config";
import httpServer from "./app.js";

const requiredEnv = [
  "DATABASE_URL",
  "ACCESS_TOKEN_SECRET",
  "REFRESH_TOKEN_SECRET",
  "FRONTEND_URL",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const PORT = process.env.PORT ?? 8000;

httpServer.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
