import { Redis as IORedis } from "ioredis";
import { Redis as UpstashRedis } from "@upstash/redis";
import { config } from "../config/env.js";

let ioRedisClient: IORedis | null = null;
let upstashClient: UpstashRedis | null = null;
let activeProvider: "upstash-rest" | "ioredis-tcp" | "memory" = "memory";
let isRedisConnected = false;
let lastRedisError: string | null = null;
let lastLatencyMs: number | null = null;

const stats = {
  hits: 0,
  misses: 0,
  writes: 0,
};

const memoryCache = new Map<string, { value: any; expiresAt: number | null }>();
const memoryLeaderboards = new Map<string, Map<string, number>>();
const memoryMeta = new Map<string, any>();
const memoryRateLimits = new Map<string, { count: number; expiresAt: number }>();

export async function connectRedis(): Promise<boolean> {
  // Priority 1: Upstash Serverless REST Redis (UPSTASH_REDIS_REST_* or Vercel KV_REST_API_*)
  if (config.upstashRestUrl && config.upstashRestToken) {
    try {
      const start = Date.now();
      const client = new UpstashRedis({
        url: config.upstashRestUrl,
        token: config.upstashRestToken,
      });
      await client.ping();
      lastLatencyMs = Date.now() - start;
      upstashClient = client;
      activeProvider = "upstash-rest";
      isRedisConnected = true;
      lastRedisError = null;
      console.log(`[Redis] Connected to Upstash Serverless Redis (${lastLatencyMs}ms).`);
      return true;
    } catch (err: any) {
      upstashClient = null;
      lastRedisError = err?.message || "Upstash connection failed";
      console.warn("[Redis] Upstash REST ping failed, falling back:", lastRedisError);
    }
  }

  // Priority 2: Standard Redis / Redis Cloud / Docker Redis via ioredis TCP/TLS
  if (config.redisUrl) {
    try {
      const start = Date.now();
      const useTls = config.redisUrl.startsWith("rediss://");
      ioRedisClient = new IORedis(config.redisUrl, {
        maxRetriesPerRequest: 2,
        retryStrategy: (times) => (times > 2 ? null : Math.min(times * 200, 1000)),
        connectTimeout: 4000,
        lazyConnect: true,
        enableOfflineQueue: false,
        ...(useTls ? { tls: { rejectUnauthorized: false } } : {}),
      });

      ioRedisClient.on("error", (err) => {
        lastRedisError = err.message;
        isRedisConnected = false;
      });

      await ioRedisClient.connect();
      await ioRedisClient.ping();
      lastLatencyMs = Date.now() - start;
      activeProvider = "ioredis-tcp";
      isRedisConnected = true;
      lastRedisError = null;
      console.log(`[Redis] Connected via TCP/TLS Redis (${lastLatencyMs}ms).`);
      return true;
    } catch (err: any) {
      isRedisConnected = false;
      ioRedisClient = null;
      activeProvider = "memory";
      lastRedisError = err?.message || "TCP Redis unavailable";
      console.warn("[Redis] Server not detected, using in-memory cache/leaderboard engine.");
      return false;
    }
  }

  activeProvider = "memory";
  isRedisConnected = false;
  lastRedisError = "REDIS_URL / KV_REST_API_URL not configured; using in-memory engine";
  console.log("[Redis] External Redis URL not set; using built-in high-speed memory cache/leaderboard engine.");
  return false;
}

export function getRedisStatus() {
  const configured = Boolean(
    (config.upstashRestUrl && config.upstashRestToken) || config.redisUrl
  );
  return {
    connected: isRedisConnected,
    configured,
    provider: activeProvider,
    mode:
      activeProvider === "upstash-rest"
        ? "upstash-redis"
        : activeProvider === "ioredis-tcp"
        ? "redis-server"
        : "in-memory-engine",
    latencyMs: lastLatencyMs,
    stats: { ...stats },
    error: lastRedisError,
  };
}

export const cacheService = {
  async get<T = any>(key: string): Promise<T | null> {
    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        const val = await upstashClient.get<T>(key);
        if (val !== null && val !== undefined) {
          stats.hits += 1;
          return val;
        }
        stats.misses += 1;
        return null;
      } catch {
        // Fallback to memory cache
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const data = await ioRedisClient.get(key);
        if (data) {
          stats.hits += 1;
          return JSON.parse(data);
        }
        stats.misses += 1;
        return null;
      } catch {
        // Fallback to memory cache
      }
    }

    const item = memoryCache.get(key);
    if (!item) {
      stats.misses += 1;
      return null;
    }
    if (item.expiresAt && Date.now() > item.expiresAt) {
      memoryCache.delete(key);
      stats.misses += 1;
      return null;
    }
    stats.hits += 1;
    return item.value;
  },

  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    stats.writes += 1;

    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        if (ttlSeconds) {
          await upstashClient.set(key, value, { ex: ttlSeconds });
        } else {
          await upstashClient.set(key, value);
        }
        return;
      } catch {
        // Fallback to memory cache
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const str = JSON.stringify(value);
        if (ttlSeconds) {
          await ioRedisClient.set(key, str, "EX", ttlSeconds);
        } else {
          await ioRedisClient.set(key, str);
        }
        return;
      } catch {
        // Fallback to memory cache
      }
    }

    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    memoryCache.set(key, { value, expiresAt });
  },

  async delete(key: string): Promise<void> {
    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        await upstashClient.del(key);
      } catch {
        // Ignore Redis error
      }
    }
    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        await ioRedisClient.del(key);
      } catch {
        // Ignore Redis error
      }
    }
    memoryCache.delete(key);
  },

  async clearPrefix(prefix: string): Promise<void> {
    for (const key of Array.from(memoryCache.keys())) {
      if (key.startsWith(prefix)) {
        memoryCache.delete(key);
      }
    }

    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        const keys = await upstashClient.keys(`${prefix}*`);
        if (keys.length > 0) await upstashClient.del(...keys);
      } catch {
        // Ignore Redis error
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const keys = await ioRedisClient.keys(`${prefix}*`);
        if (keys.length > 0) await ioRedisClient.del(...keys);
      } catch {
        // Ignore Redis error
      }
    }
  },
};

export const leaderboardService = {
  async recordScore(
    boardKey: string,
    memberId: string,
    score: number,
    meta?: { studentName?: string; accuracy?: number }
  ): Promise<void> {
    if (meta) {
      memoryMeta.set(memberId, { ...(memoryMeta.get(memberId) || {}), ...meta });
    }

    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        await upstashClient.zadd(boardKey, { score, member: memberId });
        if (meta) {
          await upstashClient.set(`ea:lb:meta:${memberId}`, meta, { ex: 60 * 60 * 24 * 30 });
        }
        return;
      } catch {
        // Fallback to memory leaderboard
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        await ioRedisClient.zadd(boardKey, score, memberId);
        if (meta) {
          await ioRedisClient.set(
            `ea:lb:meta:${memberId}`,
            JSON.stringify(meta),
            "EX",
            60 * 60 * 24 * 30
          );
        }
        return;
      } catch {
        // Fallback to memory leaderboard
      }
    }

    if (!memoryLeaderboards.has(boardKey)) {
      memoryLeaderboards.set(boardKey, new Map());
    }
    memoryLeaderboards.get(boardKey)!.set(memberId, score);
  },

  async getMetaBatch(memberIds: string[]): Promise<Record<string, { studentName?: string; accuracy?: number }>> {
    const out: Record<string, { studentName?: string; accuracy?: number }> = {};
    if (memberIds.length === 0) return out;

    const keys = memberIds.map((id) => `ea:lb:meta:${id}`);

    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        const vals = await upstashClient.mget<Array<{ studentName?: string; accuracy?: number } | null>>(...keys);
        memberIds.forEach((id, idx) => {
          if (vals[idx]) out[id] = vals[idx]!;
        });
        return out;
      } catch {
        // Fallback below
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const vals = await ioRedisClient.mget(...keys);
        memberIds.forEach((id, idx) => {
          if (vals[idx]) out[id] = JSON.parse(vals[idx]!);
        });
        return out;
      } catch {
        // Fallback below
      }
    }

    memberIds.forEach((id) => {
      if (memoryMeta.has(id)) out[id] = memoryMeta.get(id);
    });
    return out;
  },

  async getTopRanks(
    boardKey: string,
    limit: number = 20
  ): Promise<Array<{ memberId: string; score: number; rank: number }>> {
    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        const results = await upstashClient.zrange<string[]>(boardKey, 0, limit - 1, {
          rev: true,
          withScores: true,
        });
        const list: Array<{ memberId: string; score: number; rank: number }> = [];
        for (let i = 0; i < results.length; i += 2) {
          list.push({
            memberId: String(results[i]),
            score: parseFloat(String(results[i + 1])),
            rank: i / 2 + 1,
          });
        }
        return list;
      } catch {
        // Fallback to memory leaderboard
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const results = await ioRedisClient.zrevrange(boardKey, 0, limit - 1, "WITHSCORES");
        const list: Array<{ memberId: string; score: number; rank: number }> = [];
        for (let i = 0; i < results.length; i += 2) {
          list.push({
            memberId: results[i],
            score: parseFloat(results[i + 1]),
            rank: i / 2 + 1,
          });
        }
        return list;
      } catch {
        // Fallback to memory leaderboard
      }
    }

    const board = memoryLeaderboards.get(boardKey);
    if (!board) return [];

    const sorted = Array.from(board.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    return sorted.map(([memberId, score], idx) => ({
      memberId,
      score,
      rank: idx + 1,
    }));
  },

  async getMemberRank(
    boardKey: string,
    memberId: string
  ): Promise<{ rank: number; score: number } | null> {
    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        const [rank, score] = await Promise.all([
          upstashClient.zrevrank(boardKey, memberId),
          upstashClient.zscore(boardKey, memberId),
        ]);
        if (rank !== null && score !== null) {
          return { rank: Number(rank) + 1, score: Number(score) };
        }
      } catch {
        // Fallback to memory leaderboard
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const rank = await ioRedisClient.zrevrank(boardKey, memberId);
        const score = await ioRedisClient.zscore(boardKey, memberId);
        if (rank !== null && score !== null) {
          return { rank: rank + 1, score: parseFloat(score) };
        }
      } catch {
        // Fallback to memory leaderboard
      }
    }

    const board = memoryLeaderboards.get(boardKey);
    if (!board || !board.has(memberId)) return null;

    const score = board.get(memberId)!;
    const sorted = Array.from(board.entries()).sort((a, b) => b[1] - a[1]);
    const rank = sorted.findIndex(([id]) => id === memberId) + 1;
    return { rank, score };
  },
};

export const rateLimitService = {
  async check(key: string, limit: number = 60, windowSeconds: number = 60) {
    const fullKey = `ea:rl:${key}`;

    if (isRedisConnected && activeProvider === "upstash-rest" && upstashClient) {
      try {
        const count = await upstashClient.incr(fullKey);
        if (count === 1) await upstashClient.expire(fullKey, windowSeconds);
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          limit,
        };
      } catch {
        // Fallback below
      }
    }

    if (isRedisConnected && activeProvider === "ioredis-tcp" && ioRedisClient) {
      try {
        const count = await ioRedisClient.incr(fullKey);
        if (count === 1) await ioRedisClient.expire(fullKey, windowSeconds);
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          limit,
        };
      } catch {
        // Fallback below
      }
    }

    const now = Date.now();
    const cur = memoryRateLimits.get(fullKey);
    if (!cur || now > cur.expiresAt) {
      memoryRateLimits.set(fullKey, { count: 1, expiresAt: now + windowSeconds * 1000 });
      return { allowed: true, remaining: limit - 1, limit };
    }
    cur.count += 1;
    return {
      allowed: cur.count <= limit,
      remaining: Math.max(0, limit - cur.count),
      limit,
    };
  },
};
