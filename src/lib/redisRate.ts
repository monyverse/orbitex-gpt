
import Redis from "ioredis";
import { RateLimiterRedis } from "rate-limiter-flexible";

const redis = new Redis(process.env.REDIS_URL || "redis://127.0.0.1:6379");

export const loginRateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "rl_login",
  points: 10,
  duration: 60,
  blockDuration: 60,
});

export const genericRateLimiter = (keyPrefix = "rl_generic", points = 60, duration = 60) => new RateLimiterRedis({
  storeClient: redis,
  keyPrefix,
  points,
  duration,
});

export async function consumeOrThrow(limiter: RateLimiterRedis, key: string) {
  try {
    await limiter.consume(key);
  } catch (e) {
    throw new Error("rate_limited");
  }
}
