import { NextRequest, NextResponse } from "next/server";
import {
  checkAdminRateLimit,
  createSessionToken,
  isAdminAuthenticated,
  isAdminConfigured,
  recordFailedAdminAttempt,
  resetAdminAttempts,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { getFirebaseStatus, isFirebaseConfigured } from "@/lib/firebase";

export async function GET(req: NextRequest) {
  const authenticated = await isAdminAuthenticated();
  const rl = await checkAdminRateLimit(req);
  const fb = getFirebaseStatus();
  return NextResponse.json({
    authenticated,
    cloudConnected: fb.connected && isFirebaseConfigured(),
    firebaseStatus: fb.connected && !isFirebaseConfigured() ? "init_error" : fb.reason,
    rateLimit: {
      locked: !rl.allowed,
      retryAfterSeconds: rl.retryAfterSeconds,
      remainingAttempts: rl.remainingAttempts,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "Admin password is not configured on the server." },
      { status: 503 }
    );
  }

  // 1. Check persistent server-side rate limit BEFORE touching password logic
  const rl = await checkAdminRateLimit(req);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: "Too many failed attempts. Access temporarily locked.",
        locked: true,
        retryAfterSeconds: rl.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
        },
      }
    );
  }

  let password = "";
  try {
    const body = await req.json();
    password = typeof body?.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!verifyAdminPassword(password)) {
    const fail = await recordFailedAdminAttempt(req);
    const status = fail.locked ? 429 : 401;
    const headers: Record<string, string> = {};
    if (fail.locked) {
      headers["Retry-After"] = String(fail.retryAfterSeconds);
    }
    return NextResponse.json(
      {
        error: fail.locked
          ? "Too many failed attempts. Access locked."
          : "Incorrect password",
        locked: fail.locked,
        retryAfterSeconds: fail.retryAfterSeconds,
        remainingAttempts: fail.remainingAttempts,
      },
      { status, headers }
    );
  }

  // Success: reset per-IP attempts and issue signed HttpOnly session cookie
  await resetAdminAttempts(req);
  const token = createSessionToken();
  const res = NextResponse.json({
    authenticated: true,
    cloudConnected: isFirebaseConfigured(),
  });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
