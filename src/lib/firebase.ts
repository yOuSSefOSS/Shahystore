import { cert, getApps, initializeApp, App } from "firebase-admin/app";
import { Firestore, getFirestore } from "firebase-admin/firestore";

interface ServiceAccountShape {
  project_id: string;
  client_email: string;
  private_key: string;
}

export type FirebaseStatusReason =
  | "ok"
  | "missing_env"
  | "invalid_json"
  | "missing_fields"
  | "init_error";

function normalizeEnvJson(raw: string): string {
  let s = raw.trim();
  // Strip accidental "FIREBASE_SERVICE_ACCOUNT_JSON=" prefix if whole line was pasted
  if (s.startsWith("FIREBASE_SERVICE_ACCOUNT_JSON=")) {
    s = s.slice("FIREBASE_SERVICE_ACCOUNT_JSON=".length).trim();
  }
  // Strip accidental surrounding single or double quotes
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  // Support base64-encoded service account JSON
  if (!s.startsWith("{")) {
    try {
      const decoded = Buffer.from(s, "base64").toString("utf-8").trim();
      if (decoded.startsWith("{")) s = decoded;
    } catch {
      // keep original
    }
  }
  return s;
}

function readServiceAccountWithStatus(): {
  sa: ServiceAccountShape | null;
  reason: FirebaseStatusReason;
} {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw || !raw.trim()) {
    return { sa: null, reason: "missing_env" };
  }

  const normalized = normalizeEnvJson(raw);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(normalized);
  } catch {
    // Handle escaped quotes inside double-quoted JSON pastes
    try {
      parsed = JSON.parse(normalized.replace(/\\"/g, '"'));
    } catch (err) {
      console.error(
        "[firebase] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:",
        err instanceof Error ? err.message : "invalid JSON"
      );
      return { sa: null, reason: "invalid_json" };
    }
  }

  if (
    !parsed ||
    typeof parsed.project_id !== "string" ||
    typeof parsed.client_email !== "string" ||
    typeof parsed.private_key !== "string" ||
    !parsed.project_id ||
    !parsed.client_email ||
    !parsed.private_key
  ) {
    return { sa: null, reason: "missing_fields" };
  }

  return {
    sa: {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      // Vercel/.env often store the key with literal "\n" sequences
      private_key: parsed.private_key.replace(/\\n/g, "\n"),
    },
    reason: "ok",
  };
}

export function getFirebaseStatus(): {
  connected: boolean;
  reason: FirebaseStatusReason;
} {
  const { sa, reason } = readServiceAccountWithStatus();
  return { connected: sa !== null, reason };
}

export function isFirebaseConfigured(): boolean {
  return getDb() !== null;
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

let cachedDb: Firestore | null = null;

/** Returns Firestore, or null when Firebase env vars are missing/invalid (local demo mode). */
export function getDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const { sa, reason } = readServiceAccountWithStatus();
  if (!sa) {
    if (reason !== "missing_env") {
      console.error("[firebase] Disabled, reason:", reason);
    }
    return null;
  }

  try {
    let app: App;
    const existing = getApps();
    if (existing.length > 0) {
      app = existing[0];
    } else {
      app = initializeApp({
        credential: cert({
          projectId: sa.project_id,
          clientEmail: sa.client_email,
          privateKey: sa.private_key,
        }),
      });
    }

    const db = getFirestore(app);
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      // settings() can only be called once per instance (hot reload) — safe to ignore
    }
    cachedDb = db;
    return db;
  } catch (err) {
    console.error(
      "[firebase] Failed to initialize Firestore:",
      err instanceof Error ? err.message : "unknown error"
    );
    return null;
  }
}
