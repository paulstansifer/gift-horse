import defaults from './firebaseConfig.json';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

const env = import.meta.env ?? {};

/**
 * Public Firebase Web App config.
 * Fill in `src/firebaseConfig.json` from the Firebase Console (Project Settings → Your apps → Web app),
 * or supply `VITE_FIREBASE_*` environment variables at build time.
 * Note: Firebase web configs are public by design; access control is enforced by `firestore.rules`.
 */
export const firebaseConfig: FirebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY as string | undefined) || defaults.apiKey,
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || defaults.authDomain,
  projectId: (env.VITE_FIREBASE_PROJECT_ID as string | undefined) || defaults.projectId,
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || defaults.storageBucket,
  messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || defaults.messagingSenderId,
  appId: (env.VITE_FIREBASE_APP_ID as string | undefined) || defaults.appId,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}
