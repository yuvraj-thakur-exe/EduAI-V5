import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { config } from "./config/env.js";
import { connectMongoDB, getMongoStatus } from "./db/mongo.js";
import { connectPostgres, getPgStatus } from "./db/postgres.js";
import { connectRedis, getRedisStatus, rateLimitService } from "./db/redis.js";
import { connectSupabase, getSupabaseStatus } from "./db/supabase.js";
import { localStore } from "./db/localStore.js";

import questionRoutes from "./routes/questionRoutes.js";
import examRoutes from "./routes/examRoutes.js";
import attemptRoutes from "./routes/attemptRoutes.js";
import mistakeRoutes from "./routes/mistakeRoutes.js";
import leaderboardRoutes from "./routes/leaderboardRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import syllabusRoutes from "./routes/syllabusRoutes.js";
import bookmarkRoutes from "./routes/bookmarkRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import { runSeed } from "./scripts/seed.js";

export const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(
  cors({
    origin: config.corsOrigin === "*" ? true : config.corsOrigin,
    credentials: true,
  })
);
if (!process.env.VERCEL) {
  app.use(morgan("dev"));
}
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

let initPromise: Promise<void> | null = null;

export async function ensureBackendInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await Promise.allSettled([
        connectRedis(),
        connectSupabase(),
        connectMongoDB(),
        connectPostgres(),
      ]);
    })();
  }
  await initPromise;
}

// Lightweight Redis-backed rate limiting for write/parse endpoints
function rateLimit(limit: number, windowSeconds: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress ||
      "anonymous";
    const key = `${req.path}:${ip}`;
    const check = await rateLimitService.check(key, limit, windowSeconds);
    res.setHeader("X-RateLimit-Limit", String(check.limit));
    res.setHeader("X-RateLimit-Remaining", String(check.remaining));
    if (!check.allowed) {
      return res.status(429).json({
        success: false,
        error: "Too many requests. Please wait a moment and try again.",
      });
    }
    next();
  };
}

// Ensure stores & Redis are connected on every serverless cold start before handling API requests
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  await ensureBackendInitialized();
  next();
});

app.get("/api/health", (_req: Request, res: Response) => {
  const localStats = localStore.listQuestions({ limit: 1 });
  return res.json({
    status: "healthy",
    app: "Entrance Arena Enterprise API",
    version: "2.1.0",
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-express",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    services: {
      localStore: {
        connected: true,
        questions: localStats.pagination.total,
        exams: localStore.listExams().length,
      },
      mongodb: getMongoStatus(),
      postgresql: getPgStatus(),
      redis: getRedisStatus(),
      supabase: getSupabaseStatus(),
    },
  });
});

app.post("/api/seed", rateLimit(10, 60), async (_req: Request, res: Response) => {
  try {
    const result = await runSeed();
    return res.json({ success: true, message: "Seed completed successfully", result });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.use("/api/attempts/submit", rateLimit(30, 60));
app.use("/api/questions/parse-paper", rateLimit(20, 60));
app.use("/api/syllabus/plan", rateLimit(30, 60));

app.use("/api/questions", questionRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/attempts", attemptRoutes);
app.use("/api/mistakes", mistakeRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/syllabus", syllabusRoutes);
app.use("/api/bookmarks", bookmarkRoutes);
app.use("/api/reports", reportRoutes);

app.get("/api", (_req: Request, res: Response) => {
  res.json({
    message: "Entrance Arena Enterprise API Server",
    docs: "/api/health",
    endpoints: [
      "/api/questions",
      "/api/exams",
      "/api/attempts",
      "/api/mistakes",
      "/api/leaderboard",
      "/api/analytics",
      "/api/syllabus",
      "/api/bookmarks",
      "/api/reports",
      "/api/health",
    ],
  });
});

app.get("/", (_req: Request, res: Response) => {
  res.json({
    message: "Entrance Arena Enterprise API Server",
    docs: "/api/health",
  });
});

app.use((req: Request, res: Response) => {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.url} not found` });
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[ServerError]:", err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || "Internal Server Error",
  });
});
