export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface FixedWindowRateLimiterOptions {
  max: number;
  windowMs: number;
  capacity: number;
  now?: (() => number) | undefined;
}

export class FixedWindowRateLimiter {
  private readonly entries = new Map<string, RateLimitEntry>();
  private readonly now: () => number;

  constructor(private readonly options: FixedWindowRateLimiterOptions) {
    if (!Number.isInteger(options.max) || options.max < 1) throw new Error("Rate-limit max must be a positive integer.");
    if (!Number.isInteger(options.windowMs) || options.windowMs < 1) throw new Error("Rate-limit windowMs must be a positive integer.");
    if (!Number.isInteger(options.capacity) || options.capacity < 1) throw new Error("Rate-limit capacity must be a positive integer.");
    this.now = options.now ?? Date.now;
  }

  consume(key: string): RateLimitResult {
    const now = this.now();
    let entry = this.entries.get(key);

    if (!entry || entry.resetAt <= now) {
      if (entry) this.entries.delete(key);
      this.makeSpace(now);
      entry = { count: 0, resetAt: now + this.options.windowMs };
      this.entries.set(key, entry);
    }

    if (entry.count >= this.options.max) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1_000)) };
    }

    entry.count += 1;
    // Keep frequently used keys from being evicted before inactive ones when capacity is reached.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return { allowed: true };
  }

  private makeSpace(now: number): void {
    if (this.entries.size < this.options.capacity) return;

    for (const [key, entry] of this.entries) {
      if (entry.resetAt <= now) this.entries.delete(key);
    }

    if (this.entries.size >= this.options.capacity) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey) this.entries.delete(oldestKey);
    }
  }
}
