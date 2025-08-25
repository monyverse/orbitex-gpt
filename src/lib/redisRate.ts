
import Redis from "ioredis";
import { RateLimiterRedis } from "rate-limiter-flexible";

const redis = new Redis(process.env.REDIS_URL || "redis://127.0.0.1:6379");

export const loginRateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "rl_login",
  points: 10, // 10 attempts
  duration: 60, // per 60 seconds
  blockDuration: 60, // block for 60 seconds if consumed
});

export const genericRateLimiter = (keyPrefix = "rl_generic", points = 60, duration = 60) => new RateLimiterRedis({
  storeClient: redis,
  keyPrefix,
  points,
  duration,
});
