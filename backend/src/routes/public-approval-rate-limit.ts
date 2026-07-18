import { FixedWindowRateLimiter, type RateLimitResult } from "../http/fixed-window-rate-limit.js";
import { publicTokenDigest } from "./helpers.js";

const windowMs = 60_000;

function normalizeIp(ip: string): string {
  return ip.toLowerCase().replace(/^::ffff:/, "");
}

export class PublicApprovalRateLimiter {
  private readonly clientIp: FixedWindowRateLimiter;
  private readonly token: FixedWindowRateLimiter;
  private readonly global: FixedWindowRateLimiter;

  constructor(now?: () => number) {
    this.clientIp = new FixedWindowRateLimiter({ max: 60, windowMs, capacity: 20_000, now });
    this.token = new FixedWindowRateLimiter({ max: 30, windowMs, capacity: 10_000, now });
    this.global = new FixedWindowRateLimiter({ max: 1_200, windowMs, capacity: 1, now });
  }

  consumeClientIp(ip: string): RateLimitResult {
    return this.clientIp.consume(normalizeIp(ip));
  }

  consumeApprovalToken(token: string): RateLimitResult {
    const tokenResult = this.token.consume(publicTokenDigest(token));
    if (!tokenResult.allowed) return tokenResult;
    return this.global.consume("public-approvals");
  }
}
