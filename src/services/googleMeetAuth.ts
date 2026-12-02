import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const MEET_SCOPES = [
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
];

// Initialize single Firebase app instance cleanly
const firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

// Google OAuth access token stored strictly in JS memory (never localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let connectedEmail: string | null = null;
let connectedDisplayName: string | null = null;
let isSigningIn = false;

type Listener = (state: MeetAuthState) => void;
const listeners = new Set<Listener>();

export interface MeetAuthState {
  isConnected: boolean;
  email: string | null;
  displayName: string | null;
  hasToken: boolean;
}

export function getMeetAuthState(): MeetAuthState {
  return {
    isConnected: Boolean(cachedAccessToken && connectedEmail),
    email: cachedAccessToken ? connectedEmail : null,
    displayName: cachedAccessToken ? connectedDisplayName : null,
    hasToken: Boolean(cachedAccessToken),
  };
}

function notifyListeners() {
  const snapshot = getMeetAuthState();
  listeners.forEach((cb) => cb(snapshot));
}

onAuthStateChanged(auth, (fbUser: FirebaseUser | null) => {
  if (!fbUser) {
    cachedAccessToken = null;
    connectedEmail = null;
    connectedDisplayName = null;
  } else if (!isSigningIn && !cachedAccessToken) {
    // Session restored without in-memory OAuth access token; require fresh user sign-in
    connectedEmail = null;
    connectedDisplayName = null;
  } else {
    connectedEmail = fbUser.email;
    connectedDisplayName = fbUser.displayName;
  }
  notifyListeners();
});

export function subscribeMeetAuth(callback: Listener): () => void {
  listeners.add(callback);
  callback(getMeetAuthState());
  return () => {
    listeners.delete(callback);
  };
}

export function getMeetAccessToken(): string | null {
  return cachedAccessToken;
}

export function invalidateMeetToken(): void {
  cachedAccessToken = null;
  notifyListeners();
}

export async function connectGoogleMeet(): Promise<MeetAuthState> {
  const provider = new GoogleAuthProvider();
  MEET_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: 'consent',
    access_type: 'online',
  });

  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);

    if (!credential?.accessToken) {
      throw new Error('Google authorization completed without a Meet OAuth access token.');
    }

    cachedAccessToken = credential.accessToken;
    connectedEmail = result.user?.email || null;
    connectedDisplayName = result.user?.displayName || null;
    notifyListeners();
    return getMeetAuthState();
  } finally {
    isSigningIn = false;
  }
}

export async function disconnectGoogleMeet(): Promise<void> {
  cachedAccessToken = null;
  connectedEmail = null;
  connectedDisplayName = null;
  await signOut(auth);
  notifyListeners();
}
