import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

/**
 * Password hashing + auth rate limiting utilities.
 *
 * Demo accounts in the seed database store legacy plaintext passwords
 * ("demo123"); every account created through /api/auth/register stores a
 * salted scrypt hash in the format:  scrypt$<salt-hex>$<hash-hex>
 * verifyPassword() accepts both formats so the demo logins keep working.
 */

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function isHashedPassword(stored: string): boolean {
  return stored.startsWith("scrypt$") && stored.split("$").length === 3;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (isHashedPassword(stored)) {
    const [, salt, hashHex] = stored.split("$");
    try {
      const expected = Buffer.from(hashHex, "hex");
      const actual = scryptSync(password, salt, SCRYPT_KEYLEN);
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }
  // legacy plaintext (seeded demo accounts only)
  return stored === password;
}

/* ------------------------------------------------------------------------- */
/* In-memory rate limiter (best-effort; per serverless instance)             */
/* ------------------------------------------------------------------------- */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

/**
 * Very small sliding-window-ish limiter: allow `limit` hits per `windowMs`
 * for each key (e.g. "login:liam@student.dev:1.2.3.4").
 * Returns true when the request is allowed; false when the limit is exceeded.
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();

  // periodic sweep so the Map cannot grow unbounded
  if (now - lastSweep > 60_000) {
    for (const [k, b] of buckets) {
      if (b.resetAt < now) buckets.delete(k);
    }
    lastSweep = now;
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/* ------------------------------------------------------------------------- */
/* Validation helpers                                                        */
/* ------------------------------------------------------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

const AVATAR_COLORS = [
  "indigo",
  "blue",
  "violet",
  "emerald",
  "amber",
  "rose",
  "cyan",
  "fuchsia",
];

export function randomAvatarColor(): string {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}
