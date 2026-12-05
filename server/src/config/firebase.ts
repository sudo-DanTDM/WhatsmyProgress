import dotenv from 'dotenv';
import admin from 'firebase-admin';

dotenv.config();

interface ServiceAccountShape {
  type?: string;
  project_id?: string;
  private_key?: string;
  client_email?: string;
  [key: string]: unknown;
}

function parseServiceAccount(rawValue: string | undefined): admin.ServiceAccount {
  if (!rawValue || rawValue.trim().length === 0) {
    throw new Error(
      'Missing FIREBASE_SERVICE_ACCOUNT environment variable. Provide either a JSON string or a base64-encoded service account JSON.'
    );
  }

  let normalized = rawValue.trim();

  // Strip surrounding single/double quotes if loaded verbatim from certain .env parsers
  if (
    (normalized.startsWith("'") && normalized.endsWith("'")) ||
    (normalized.startsWith('"') && normalized.endsWith('"'))
  ) {
    normalized = normalized.slice(1, -1).trim();
  }

  let jsonText = normalized;
  if (!normalized.startsWith('{')) {
    try {
      jsonText = Buffer.from(normalized, 'base64').toString('utf8').trim();
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT is neither valid JSON nor valid base64-encoded JSON.');
    }
  }

  let parsed: ServiceAccountShape;
  try {
    parsed = JSON.parse(jsonText) as ServiceAccountShape;
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown JSON parse error';
    throw new Error(`Failed to parse FIREBASE_SERVICE_ACCOUNT as JSON: ${detail}`);
  }

  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT is missing required fields (project_id, client_email, private_key).'
    );
  }

  return {
    ...parsed,
    projectId: parsed.project_id,
    clientEmail: parsed.client_email,
    privateKey: parsed.private_key.replace(/\\n/g, '\n'),
  } as admin.ServiceAccount;
}

if (admin.apps.length === 0) {
  const serviceAccount = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

export const auth = admin.auth();
export const db = admin.firestore();
export { admin };
