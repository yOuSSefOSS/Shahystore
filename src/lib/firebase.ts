import { cert, getApps, initializeApp, App } from "firebase-admin/app";
import { Firestore, getFirestore } from "firebase-admin/firestore";

interface ServiceAccountShape {
  project_id: string;
  client_email: string;
  private_key: string;
}

function readServiceAccount(): ServiceAccountShape | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      return null;
    }
    return {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      // Vercel/.env often store the key with literal "\n" sequences
      private_key: String(parsed.private_key).replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
}

export function isFirebaseConfigured(): boolean {
  return readServiceAccount() !== null;
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

let cachedDb: Firestore | null = null;

/** Returns Firestore, or null when Firebase env vars are missing (local demo mode). */
export function getDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const sa = readServiceAccount();
  if (!sa) return null;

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
}
