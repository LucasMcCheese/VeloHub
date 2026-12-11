import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { HubPreferences, PlayerProgress } from '../types';
import { DEFAULT_PREFERENCES, DEFAULT_PROGRESS } from './storage';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function clampString(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function clampStringList(list: unknown, maxItems: number): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 128)
    .slice(0, maxItems);
}

function clampNumberRecord(record: unknown, maxKeys: number): Record<string, number> {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return {};
  const entries = Object.entries(record as Record<string, unknown>)
    .filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort((a, b) => (b[1] as number) - (a[1] as number))
    .slice(0, maxKeys);
  return Object.fromEntries(entries) as Record<string, number>;
}

export function sanitizePreferencesForCloud(prefs: HubPreferences): HubPreferences {
  const validThemes = new Set(['velodock', 'midnight', 'obsidian', 'slate', 'mocha']);
  const validCloaks = new Set(['none', 'classroom', 'drive', 'desmos', 'canvas', 'wikipedia', 'custom']);
  const validViews = new Set(['home', 'catalog', 'movies', 'music']);
  const hex = /^#[0-9a-fA-F]{6}$/.test(prefs.accentHex) ? prefs.accentHex : DEFAULT_PREFERENCES.accentHex;

  return {
    themeId: validThemes.has(prefs.themeId) ? prefs.themeId : DEFAULT_PREFERENCES.themeId,
    accentHex: hex.slice(0, 16),
    cloakPreset: validCloaks.has(prefs.cloakPreset) ? prefs.cloakPreset : DEFAULT_PREFERENCES.cloakPreset,
    customCloakTitle: clampString(prefs.customCloakTitle, DEFAULT_PREFERENCES.customCloakTitle, 120),
    panicKey: clampString(prefs.panicKey, 'Escape', 24) || 'Escape',
    soundEnabled: Boolean(prefs.soundEnabled),
    autoLevelAudio: Boolean(prefs.autoLevelAudio),
    cardDensity: prefs.cardDensity === 'compact' ? 'compact' : 'comfortable',
    showQuickDock: Boolean(prefs.showQuickDock),
    clock24Hour: Boolean(prefs.clock24Hour),
    reduceMotion: Boolean(prefs.reduceMotion),
    autoSwitchMirrors: Boolean(prefs.autoSwitchMirrors),
    defaultView: validViews.has(prefs.defaultView) ? prefs.defaultView : 'home',
  };
}

export function sanitizeProgressForCloud(progress: PlayerProgress): PlayerProgress {
  return {
    favorites: clampStringList(progress.favorites, 250),
    recentIds: clampStringList(progress.recentIds, 60),
    playtimeByGame: clampNumberRecord(progress.playtimeByGame, 450),
    highScores: clampNumberRecord(progress.highScores, 450),
    playCounts: clampNumberRecord(progress.playCounts, 450),
    favoriteTracks: clampStringList(progress.favoriteTracks ?? [], 250),
    favoriteMovies: clampStringList(progress.favoriteMovies ?? [], 250),
    recentMovieIds: clampStringList(progress.recentMovieIds ?? [], 60),
  };
}

export interface CloudUserState {
  preferences: HubPreferences;
  progress: PlayerProgress;
  existed: boolean;
}

export async function loadCloudUserState(user: User): Promise<CloudUserState> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {
        preferences: { ...DEFAULT_PREFERENCES },
        progress: { ...DEFAULT_PROGRESS },
        existed: false,
      };
    }
    const data = snap.data();
    return {
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(data.preferences || {}),
      },
      progress: {
        ...DEFAULT_PROGRESS,
        ...(data.progress || {}),
      },
      existed: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudUserState(
  user: User,
  preferences: HubPreferences,
  progress: PlayerProgress
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const cleanPrefs = sanitizePreferencesForCloud(preferences);
  const cleanProg = sanitizeProgressForCloud(progress);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        displayName: clampString(user.displayName, 'VeloHub Player', 120),
        email: clampString(user.email, '', 254),
        photoURL: clampString(user.photoURL, '', 512),
        preferences: cleanPrefs,
        progress: cleanProg,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: clampString(user.displayName, 'VeloHub Player', 120),
        email: clampString(user.email, '', 254),
        photoURL: clampString(user.photoURL, '', 512),
        preferences: cleanPrefs,
        progress: cleanProg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
