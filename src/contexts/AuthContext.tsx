import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  linkWithPopup,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  testFirestoreConnection,
} from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import { ApprovalAuditInput, UserProfile, UserRole } from '../types/auth';

const BOOTSTRAP_ADMIN_EMAIL = 'sonich8171@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  isVerified: boolean;
  isManagerOrAdmin: boolean;
  isAdmin: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshAuthUser: () => Promise<void>;
  linkGoogleAccount: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  recordApprovalAuditLog: (entry: ApprovalAuditInput) => Promise<void>;
  listAllUsers: () => Promise<UserProfile[]>;
  updateUserRole: (targetUid: string, newRole: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown, emailHint?: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please complete or close it.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication. Add this domain under Firebase Console -> Authentication -> Settings -> Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled in Firebase Console. Enable Google and Email/Password providers in Authentication -> Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. If you originally registered with Google, click "Continue with Google" instead.';
    case 'auth/email-already-in-use':
      return emailHint
        ? `An account already exists for ${emailHint}. Sign in with your existing method or use "Forgot Password" to recover access.`
        : 'An account already exists with this email address. Sign in with your existing method.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Sign in with your original method first, then link Google from your Account Settings.';
    case 'auth/credential-already-in-use':
      return 'This Google account is already linked to another MiniP2P user profile.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose at least 8 characters with letters and numbers.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
    default:
      return error instanceof Error
        ? error.message
        : 'Authentication failed. Please try again.';
  }
}

function sanitizeString(value: string | null | undefined, maxLen: number, fallback = ''): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isAdminRecord, setIsAdminRecord] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const syncUserProfile = useCallback(async (user: User) => {
    if (!user.emailVerified) {
      setProfile(null);
      setIsAdminRecord(false);
      return;
    }

    setProfileLoading(true);
    const userPath = `users/${user.uid}`;
    const adminPath = `admins/${user.uid}`;

    try {
      let adminDocExists = false;
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        adminDocExists = adminSnap.exists();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, adminPath);
      }

      const isBootstrapAdmin =
        user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
      const verifiedAdmin = adminDocExists || isBootstrapAdmin;
      setIsAdminRecord(verifiedAdmin);

      let existingSnap;
      try {
        existingSnap = await getDoc(doc(db, 'users', user.uid));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userPath);
      }

      const providers = Array.from(
        new Set(
          user.providerData
            .map((p) => p.providerId)
            .filter((p): p is string => Boolean(p))
        )
      ).slice(0, 5);
      if (providers.length === 0) {
        providers.push('password');
      }

      const safeEmail = sanitizeString(user.email, 254, 'unknown@minip2p.local');
      const fallbackName = safeEmail.split('@')[0] || 'MiniP2P User';
      const safeName = sanitizeString(user.displayName, 120, fallbackName);
      const safePhoto = sanitizeString(user.photoURL, 512, '');

      if (!existingSnap.exists()) {
        const assignedRole: UserRole = verifiedAdmin ? 'admin' : 'buyer';
        const createPayload: Record<string, unknown> = {
          uid: user.uid,
          email: safeEmail,
          displayName: safeName,
          role: assignedRole,
          providers,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        };
        if (safePhoto) {
          createPayload.photoURL = safePhoto;
        }

        try {
          await setDoc(doc(db, 'users', user.uid), createPayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, userPath);
        }

        setProfile({
          uid: user.uid,
          email: safeEmail,
          displayName: safeName,
          photoURL: safePhoto || undefined,
          role: assignedRole,
          providers,
        });
      } else {
        const existingData = existingSnap.data() as UserProfile;
        const updatePayload: Record<string, unknown> = {
          email: safeEmail,
          displayName: safeName,
          providers,
          updatedAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        };
        if (safePhoto) {
          updatePayload.photoURL = safePhoto;
        }

        try {
          await updateDoc(doc(db, 'users', user.uid), updatePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        }

        setProfile({
          uid: user.uid,
          email: safeEmail,
          displayName: safeName,
          photoURL: safePhoto || existingData.photoURL,
          role: existingData.role || 'buyer',
          providers,
        });
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Failed to synchronize user profile.'
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void syncUserProfile(user);
      } else {
        setProfile(null);
        setIsAdminRecord(false);
      }
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        await syncUserProfile(cred.user);
      }
      return true;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code === 'auth/account-exists-with-different-credential') {
        const email =
          typeof error === 'object' &&
          error !== null &&
          'customData' in error &&
          typeof (error as { customData?: { email?: string } }).customData?.email ===
            'string'
            ? (error as { customData: { email: string } }).customData.email
            : undefined;
        if (email) {
          try {
            const methods = await fetchSignInMethodsForEmail(auth, email);
            if (methods.includes('password')) {
              setAuthError(
                `An account already exists for ${email} using Email & Password. Sign in with your password first, then link Google from your profile menu.`
              );
              return false;
            }
          } catch {
            // Fall through to standard message when email enumeration protection is active
          }
        }
      }
      setAuthError(mapFirebaseAuthError(error));
      return false;
    }
  }, [syncUserProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (cred.user) {
          await syncUserProfile(cred.user);
        }
        return true;
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error, email.trim()));
        return false;
      }
    },
    [syncUserProfile]
  );

  const registerWithEmail = useCallback(
    async (
      displayName: string,
      email: string,
      password: string
    ): Promise<boolean> => {
      setAuthError(null);
      const cleanName = sanitizeString(displayName, 120);
      const cleanEmail = email.trim();
      if (!cleanName) {
        setAuthError('Full name is required.');
        return false;
      }
      if (password.length < 8) {
        setAuthError('Password must be at least 8 characters long.');
        return false;
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setFirebaseUser({ ...cred.user });
        return true;
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error, cleanEmail));
        return false;
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setAuthError('Enter your registered email address first.');
      return false;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, cleanEmail));
      return false;
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    if (!auth.currentUser) return false;
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
      return false;
    }
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<void> => {
    setAuthError(null);
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setFirebaseUser(auth.currentUser);
    if (auth.currentUser.emailVerified) {
      await syncUserProfile(auth.currentUser);
    }
  }, [syncUserProfile]);

  const linkGoogleAccount = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    if (!auth.currentUser) return false;
    try {
      const res = await linkWithPopup(auth.currentUser, googleProvider);
      await syncUserProfile(res.user);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
      return false;
    }
  }, [syncUserProfile]);

  const signOutUser = useCallback(async (): Promise<void> => {
    setAuthError(null);
    await signOut(auth);
    setProfile(null);
    setIsAdminRecord(false);
  }, []);

  const isVerified = Boolean(firebaseUser?.emailVerified);
  const isAdmin = Boolean(isVerified && (isAdminRecord || profile?.role === 'admin'));
  const isManagerOrAdmin = Boolean(
    isVerified && (isAdmin || profile?.role === 'manager')
  );

  const recordApprovalAuditLog = useCallback(
    async (entry: ApprovalAuditInput): Promise<void> => {
      if (!auth.currentUser || !isManagerOrAdmin) return;
      const auditPath = 'approvalAuditLogs';
      try {
        const payload: Record<string, unknown> = {
          poNumber: sanitizeString(entry.poNumber, 32, 'PO-UNKNOWN'),
          poAmount: Number(entry.poAmount) || 0,
          decision: entry.decision,
          actorUid: auth.currentUser.uid,
          actorEmail: sanitizeString(auth.currentUser.email, 254, 'unknown@minip2p.local'),
          actorName: sanitizeString(
            profile?.displayName || auth.currentUser.displayName,
            120,
            'Plant Manager'
          ),
          createdAt: serverTimestamp(),
        };
        const cleanNotes = sanitizeString(entry.notes, 500);
        if (cleanNotes) {
          payload.notes = cleanNotes;
        }
        await addDoc(collection(db, auditPath), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, auditPath);
      }
    },
    [isManagerOrAdmin, profile?.displayName]
  );

  const listAllUsers = useCallback(async (): Promise<UserProfile[]> => {
    if (!isAdmin) return [];
    const path = 'users';
    try {
      const q = query(collection(db, path), orderBy('email', 'asc'), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as UserProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }, [isAdmin]);

  const updateUserRole = useCallback(
    async (targetUid: string, newRole: UserRole): Promise<void> => {
      if (!isAdmin) return;
      const path = `users/${targetUid}`;
      try {
        await updateDoc(doc(db, 'users', targetUid), {
          role: newRole,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isAdmin]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      authReady,
      profileLoading,
      isVerified,
      isManagerOrAdmin,
      isAdmin,
      authError,
      clearAuthError,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      linkGoogleAccount,
      signOutUser,
      recordApprovalAuditLog,
      listAllUsers,
      updateUserRole,
    }),
    [
      firebaseUser,
      profile,
      authReady,
      profileLoading,
      isVerified,
      isManagerOrAdmin,
      isAdmin,
      authError,
      clearAuthError,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      linkGoogleAccount,
      signOutUser,
      recordApprovalAuditLog,
      listAllUsers,
      updateUserRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
