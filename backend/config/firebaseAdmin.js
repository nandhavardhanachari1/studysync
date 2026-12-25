
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { readFile } from 'node:fs/promises';

async function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    const decoded = Buffer.from(
      process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
      'base64'
    ).toString('utf8');

    return JSON.parse(decoded);
  }

  const localCredentials = await readFile(
    new URL('../serviceAccountKey.json', import.meta.url),
    'utf8'
  );

  return JSON.parse(localCredentials);
}

const serviceAccount = await loadServiceAccount();

const app = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: cert(serviceAccount)
    });

export const firebaseAdminApp = app;
export const firebaseAuth = getAuth(app);
