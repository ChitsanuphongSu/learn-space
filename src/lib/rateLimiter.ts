export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
  resetEpochSec: number;
}

export interface SlidingWindowRateLimiter {
  check: (clientKey: string, nowMs?: number) => RateLimitDecision;
  reset: () => void;
}

/**
 * Lightweight, zero-dependency sliding-window rate limiter for Express AI endpoints.
 * Automatically prunes stale IP buckets to guarantee bounded memory usage.
 */
export function createRateLimiter(options: RateLimiterOptions): SlidingWindowRateLimiter {
  const { windowMs, maxRequests } = options;
  const buckets = new Map<string, number[]>();
  let opsSincePrune = 0;

  const pruneStale = (cutoffMs: number) => {
    for (const [key, timestamps] of buckets.entries()) {
      const active = timestamps.filter((ts) => ts > cutoffMs);
      if (active.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, active);
      }
    }
  };

  return {
    check(clientKey: string, nowMs: number = Date.now()): RateLimitDecision {
      const key = (clientKey || 'unknown').trim() || 'unknown';
      const cutoff = nowMs - windowMs;

      opsSincePrune += 1;
      if (opsSincePrune >= 100) {
        opsSincePrune = 0;
        pruneStale(cutoff);
      }

      const recent = (buckets.get(key) || []).filter((ts) => ts > cutoff);

      if (recent.length >= maxRequests) {
        buckets.set(key, recent);
        const oldestInWindow = recent[0] ?? nowMs;
        const resetMs = oldestInWindow + windowMs;
        const retryAfterSec = Math.max(1, Math.ceil((resetMs - nowMs) / 1000));
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          retryAfterSec,
          resetEpochSec: Math.ceil(resetMs / 1000),
        };
      }

      recent.push(nowMs);
      buckets.set(key, recent);
      const oldestInWindow = recent[0] ?? nowMs;
      const resetMs = oldestInWindow + windowMs;

      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - recent.length),
        retryAfterSec: 0,
        resetEpochSec: Math.ceil(resetMs / 1000),
      };
    },
    reset() {
      buckets.clear();
      opsSincePrune = 0;
    },
  };
}
