'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureAuthPersistence,
  FIREBASE_PROJECT_ID,
  googleProvider,
  OWNER_EMAIL,
} from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { emailToInviteKey, type TeamMember } from '@/lib/types';

function formatAuthError(err: unknown): string {
  const errObj = err as { code?: string; message?: string };
  const code = errObj?.code || '';
  const msg = errObj?.message || String(err);
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum selesai. Silakan klik masuk lagi.';
  }
  if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
    return 'Permintaan login sebelumnya masih berjalan. Tutup jendela login lain lalu coba lagi.';
  }
  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return 'Popup login diblokir oleh browser. Izinkan popup atau buka aplikasi di tab baru lalu masuk lagi.';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    return `Domain "${hostname}" belum diizinkan di Firebase Console proyek "${FIREBASE_PROJECT_ID}" (Authentication → Settings → Authorized domains).`;
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'Login Google belum diaktifkan di Firebase Console (Authentication → Sign-in method → Google).';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'Koneksi ke server Google/Firebase gagal. Periksa koneksi internet lalu coba lagi.';
  }
  if (code === 'auth/web-storage-unsupported' || msg.includes('web-storage-unsupported')) {
    return 'Browser memblokir penyimpanan login di jendela ini. Buka aplikasi di tab baru lalu coba lagi.';
  }
  if (code === 'auth/invalid-api-key' || msg.includes('invalid-api-key')) {
    return 'Konfigurasi Firebase API key tidak valid. Periksa kembali firebase-applet-config.json.';
  }
  console.error('Google Sign-In error:', code, msg);
  return `Gagal masuk dengan Google${code ? ` (${code})` : ''}. Coba buka aplikasi di tab baru atau muat ulang halaman.`;
}

interface AuthContextValue {
  user: User | null;
  profile: TeamMember | null;
  authReady: boolean;
  isAuthorized: boolean;
  isOwner: boolean;
  authLoading: boolean;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<TeamMember | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const signInInFlightRef = useRef(false);

  const ensureMemberProfile = useCallback(async (firebaseUser: User): Promise<TeamMember | null> => {
    const email = (firebaseUser.email || '').trim().toLowerCase();
    const displayName = (firebaseUser.displayName || email.split('@')[0] || 'Pengguna').slice(0, 100);

    if (!firebaseUser.emailVerified || !email) {
      setAuthError('Email akun Google belum terverifikasi.');
      return null;
    }

    const memberRef = doc(db, 'teamMembers', firebaseUser.uid);

    try {
      const existingSnap = await getDoc(memberRef);
      if (existingSnap.exists()) {
        return { id: existingSnap.id, ...(existingSnap.data() as Omit<TeamMember, 'id'>) };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `teamMembers/${firebaseUser.uid}`);
    }

    // Bootstrapped owner registers as active owner
    if (email === OWNER_EMAIL.toLowerCase()) {
      const newOwner = {
        uid: firebaseUser.uid,
        email,
        displayName,
        role: 'owner' as const,
        branchId: '',
        status: 'active' as const,
        inviteKey: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(memberRef, newOwner);
        const snap = await getDoc(memberRef);
        return snap.exists()
          ? { id: snap.id, ...(snap.data() as Omit<TeamMember, 'id'>) }
          : null;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `teamMembers/${firebaseUser.uid}`);
      }
    }

    // Check if employee email was pre-verified/invited by the owner
    const inviteKey = emailToInviteKey(email);
    const inviteRef = doc(db, 'teamInvites', inviteKey);
    try {
      const inviteSnap = await getDoc(inviteRef);
      if (inviteSnap.exists()) {
        const inviteData = inviteSnap.data();
        if (inviteData.email === email && inviteData.status === 'invited') {
          const batch = writeBatch(db);
          batch.set(memberRef, {
            uid: firebaseUser.uid,
            email,
            displayName: (inviteData.displayName || displayName).slice(0, 100),
            role: 'staff',
            branchId: inviteData.branchId || '',
            status: 'active',
            inviteKey,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(inviteRef, {
            status: 'claimed',
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          const claimedSnap = await getDoc(memberRef);
          return claimedSnap.exists()
            ? { id: claimedSnap.id, ...(claimedSnap.data() as Omit<TeamMember, 'id'>) }
            : null;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `teamInvites/${inviteKey}`);
    }

    // Otherwise create pending staff profile awaiting owner verification
    try {
      await setDoc(memberRef, {
        uid: firebaseUser.uid,
        email,
        displayName,
        role: 'staff',
        branchId: '',
        status: 'pending',
        inviteKey: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const pendingSnap = await getDoc(memberRef);
      return pendingSnap.exists()
        ? { id: pendingSnap.id, ...(pendingSnap.data() as Omit<TeamMember, 'id'>) }
        : null;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `teamMembers/${firebaseUser.uid}`);
    }
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setUser(firebaseUser);
      setAuthError('');

      if (firebaseUser) {
        try {
          const member = await ensureMemberProfile(firebaseUser);
          setProfile(member);

          // Listen in real time so employee immediately enters/exits when owner verifies or revokes access
          const memberRef = doc(db, 'teamMembers', firebaseUser.uid);
          unsubProfile = onSnapshot(
            memberRef,
            (snap) => {
              if (snap.exists()) {
                setProfile({
                  id: snap.id,
                  ...(snap.data() as Omit<TeamMember, 'id'>),
                });
              } else {
                setProfile(null);
                setAuthError(
                  `Akses akun Anda belum disetujui atau telah dicabut oleh pemilik (${OWNER_EMAIL}).`
                );
              }
            },
            (err) => {
              console.error('Failed to sync member profile:', err);
            }
          );
        } catch (err) {
          console.error('Failed to resolve member profile:', err);
          setAuthError('Gagal memuat profil akun. Silakan coba masuk kembali.');
          setProfile(null);
        }
      } else {
        setProfile(null);
      }

      setAuthReady(true);
    });

    return () => {
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [ensureMemberProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (signInInFlightRef.current) return;
    signInInFlightRef.current = true;
    setAuthLoading(true);
    setAuthError('');
    try {
      await ensureAuthPersistence();
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setUser(cred.user);
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      signInInFlightRef.current = false;
      setAuthLoading(false);
    }
  }, []);

  const logOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      setProfile(null);
      setUser(null);
      setAuthError('');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const member = await ensureMemberProfile(user);
    setProfile(member);
  }, [user, ensureMemberProfile]);

  const isOwner = Boolean(
    profile &&
      profile.status === 'active' &&
      (profile.role === 'owner' ||
        (user?.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase()))
  );

  const isAuthorized = Boolean(isOwner || (profile && profile.status === 'active'));

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAuthorized,
        isOwner,
        authLoading,
        authError,
        signInWithGoogle,
        logOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
