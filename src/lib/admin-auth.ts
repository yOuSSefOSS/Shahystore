import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getDb } from "./firebase";

const SESSION_COOKIE_NAME = "shahy_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || "";
}

export function isAdminConfigured(): boolean {
  return getAdminPassword().length > 0;
}

// Inescapable Rate Limiting Constants
const MAX_IP_ATTEMPTS = 5;
const MAX_GLOBAL_ATTEMPTS = 15;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 min rolling window
const LOCKOUT_TIERS_MS = [
  15 * 60 * 1000, // 1st lockout: 15 minutes
  30 * 60 * 1000, // 2nd lockout: 30 minutes
  60 * 60 * 1000, // 3rd lockout: 1 hour
  4 * 60 * 60 * 1000, // 4th+: 4 hours
];

interface RateLimitRecord {
  key: string;
  attempts: number;
  locked_until: string | null;
  last_attempt_at: string;
  total_lockouts: number;
}

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_RL_FILE = path.join(LOCAL_DATA_DIR, "rate-limit.json");

function getSigningSecret(): string {
  if (process.env.ADMIN_SESSION_SECRET) {
    return process.env.ADMIN_SESSION_SECRET;
  }
  const pw = getAdminPassword();
  if (!pw) {
    throw new Error("ADMIN_SESSION_SECRET and ADMIN_PASSWORD are not configured");
  }
  return crypto
    .createHash("sha256")
    .update(`shahy-bags-session:${pw}`)
    .digest("hex");
}

export function getClientIpHash(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const cfIp = req.headers.get("cf-connecting-ip");
  const rawIp =
    cfIp?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    realIp?.trim() ||
    "unknown-client";
  const ua = req.headers.get("user-agent") || "";
  // Hash IP so raw IPs aren't stored in plaintext
  const ipHash = crypto
    .createHash("sha256")
    .update(`ip:${rawIp}:${ua.slice(0, 48)}`)
    .digest("hex")
    .slice(0, 32);
  return `ip:${ipHash}`;
}

function readLocalRateLimits(): Record<string, RateLimitRecord> {
  try {
    if (!fs.existsSync(LOCAL_RL_FILE)) return {};
    return JSON.parse(fs.readFileSync(LOCAL_RL_FILE, "utf-8"));
  } catch {
    return {};
  }
}

function writeLocalRateLimits(data: Record<string, RateLimitRecord>): void {
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_RL_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // ignore fs errors in read-only environments
  }
}

async function getRateLimitRecord(key: string): Promise<RateLimitRecord | null> {
  const db = getDb();
  if (db) {
    const doc = await db.collection("admin_login_attempts").doc(key).get();
    return doc.exists ? (doc.data() as RateLimitRecord) : null;
  }
  const store = readLocalRateLimits();
  return store[key] || null;
}

async function upsertRateLimitRecord(record: RateLimitRecord): Promise<void> {
  const db = getDb();
  if (db) {
    await db.collection("admin_login_attempts").doc(record.key).set(record);
    return;
  }
  const store = readLocalRateLimits();
  store[record.key] = record;
  writeLocalRateLimits(store);
}

async function clearRateLimitRecord(key: string): Promise<void> {
  const db = getDb();
  if (db) {
    await db.collection("admin_login_attempts").doc(key).delete();
    return;
  }
  const store = readLocalRateLimits();
  delete store[key];
  writeLocalRateLimits(store);
}

export async function checkAdminRateLimit(req: NextRequest): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}> {
  const now = Date.now();
  const ipKey = getClientIpHash(req);
  const keysToCheck = [
    { key: ipKey, max: MAX_IP_ATTEMPTS },
    { key: "global", max: MAX_GLOBAL_ATTEMPTS },
  ];

  let minRemaining = MAX_IP_ATTEMPTS;

  for (const { key, max } of keysToCheck) {
    const rec = await getRateLimitRecord(key);
    if (!rec) continue;

    if (rec.locked_until) {
      const lockedUntilMs = new Date(rec.locked_until).getTime();
      if (lockedUntilMs > now) {
        return {
          allowed: false,
          retryAfterSeconds: Math.ceil((lockedUntilMs - now) / 1000),
          remainingAttempts: 0,
        };
      }
    }

    const lastMs = new Date(rec.last_attempt_at).getTime();
    const activeAttempts = now - lastMs > ATTEMPT_WINDOW_MS ? 0 : rec.attempts;
    const rem = Math.max(0, max - activeAttempts);
    if (key === ipKey) {
      minRemaining = rem;
    }
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingAttempts: minRemaining,
  };
}

export async function recordFailedAdminAttempt(req: NextRequest): Promise<{
  locked: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}> {
  const now = Date.now();
  const ipKey = getClientIpHash(req);
  const targets = [
    { key: ipKey, max: MAX_IP_ATTEMPTS },
    { key: "global", max: MAX_GLOBAL_ATTEMPTS },
  ];

  let locked = false;
  let retryAfterSeconds = 0;
  let remainingAttempts = MAX_IP_ATTEMPTS;

  for (const { key, max } of targets) {
    const existing = await getRateLimitRecord(key);
    const lastMs = existing ? new Date(existing.last_attempt_at).getTime() : 0;
    const expiredWindow = now - lastMs > ATTEMPT_WINDOW_MS;
    const nextAttempts = expiredWindow ? 1 : (existing?.attempts || 0) + 1;

    let lockedUntil: string | null = null;
    let totalLockouts = existing?.total_lockouts || 0;

    if (nextAttempts >= max) {
      const tierIdx = Math.min(totalLockouts, LOCKOUT_TIERS_MS.length - 1);
      const lockoutDurationMs = LOCKOUT_TIERS_MS[tierIdx];
      lockedUntil = new Date(now + lockoutDurationMs).toISOString();
      totalLockouts += 1;
      locked = true;
      retryAfterSeconds = Math.max(
        retryAfterSeconds,
        Math.ceil(lockoutDurationMs / 1000)
      );
    }

    await upsertRateLimitRecord({
      key,
      attempts: nextAttempts >= max ? 0 : nextAttempts,
      locked_until: lockedUntil,
      last_attempt_at: new Date(now).toISOString(),
      total_lockouts: totalLockouts,
    });

    if (key === ipKey) {
      remainingAttempts = locked ? 0 : Math.max(0, max - nextAttempts);
    }
  }

  // Constant friction delay to defeat automated brute-force scripts
  await new Promise((r) => setTimeout(r, 400));

  return { locked, retryAfterSeconds, remainingAttempts };
}

export async function resetAdminAttempts(req: NextRequest): Promise<void> {
  const ipKey = getClientIpHash(req);
  await clearRateLimitRecord(ipKey);
}

export function verifyAdminPassword(candidate: string): boolean {
  const configuredPassword = getAdminPassword();
  if (!configuredPassword) return false;
  const expectedBuf = Buffer.from(configuredPassword, "utf-8");
  const candidateBuf = Buffer.from(candidate, "utf-8");
  const maxLen = Math.max(expectedBuf.length, candidateBuf.length, 32);
  const paddedExpected = Buffer.alloc(maxLen);
  const paddedCandidate = Buffer.alloc(maxLen);
  expectedBuf.copy(paddedExpected);
  candidateBuf.copy(paddedCandidate);
  const equalBytes = crypto.timingSafeEqual(paddedExpected, paddedCandidate);
  return equalBytes && expectedBuf.length === candidateBuf.length;
}

export function createSessionToken(): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || (!process.env.ADMIN_SESSION_SECRET && !isAdminConfigured())) {
    return false;
  }
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${expStr}.${nonce}`)
    .digest("hex");
  try {
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expectedSig, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };
