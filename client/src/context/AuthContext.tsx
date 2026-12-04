import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { authApi, getErrorMessage } from '../services/api';
import type { UserProfile, UserRole } from '../types/contract';

export function getDashboardRoute(role: UserRole): string {
  switch (role) {
    case 'ULTRA_ADMIN':
      return '/ultra-admin';
    case 'SCHOOL_ADMIN':
      return '/school-admin';
    case 'TEACHER':
      return '/teacher';
    case 'PARENT':
      return '/portal';
  }
}

interface AuthContextValue {
  firebaseUser: User | null;
  user: UserProfile | null;
  loading: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<UserProfile>;
  registerParent: (params: {
    name: string;
    email: string;
    password: string;
    schoolId: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const suppressAutoSyncRef = useRef<boolean>(false);

  const fetchBackendProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const { user: profile } = await authApi.getMe();
      setUser(profile);
      setAuthError(null);
      return profile;
    } catch (err) {
      setUser(null);
      setAuthError(getErrorMessage(err, 'Failed to load user profile.'));
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);

      if (!fbUser) {
        setUser(null);
        setAuthError(null);
        setLoading(false);
        return;
      }

      if (suppressAutoSyncRef.current) {
        return;
      }

      setLoading(true);
      await fetchBackendProfile();
      setLoading(false);
    });

    return () => unsubscribe();
  }, [fetchBackendProfile]);

  const login = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    setAuthError(null);
    suppressAutoSyncRef.current = true;
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      const { user: profile } = await authApi.getMe();
      setFirebaseUser(auth.currentUser);
      setUser(profile);
      setLoading(false);
      return profile;
    } catch (err) {
      setUser(null);
      const message = getErrorMessage(err, 'Invalid email or password.');
      setAuthError(message);
      throw err;
    } finally {
      suppressAutoSyncRef.current = false;
    }
  }, []);

  const registerParent = useCallback(
    async ({
      name,
      email,
      password,
      schoolId,
    }: {
      name: string;
      email: string;
      password: string;
      schoolId: string;
    }): Promise<UserProfile> => {
      setAuthError(null);
      suppressAutoSyncRef.current = true;
      try {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        const { user: profile } = await authApi.registerParent({
          name: name.trim(),
          schoolId,
        });
        setFirebaseUser(auth.currentUser);
        setUser(profile);
        setLoading(false);
        return profile;
      } catch (err) {
        // Roll back newly created Firebase Auth user if backend registration fails
        if (auth.currentUser) {
          await signOut(auth).catch(() => undefined);
        }
        setUser(null);
        const message = getErrorMessage(err, 'Parent registration failed.');
        setAuthError(message);
        throw err;
      } finally {
        suppressAutoSyncRef.current = false;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setUser(null);
    setAuthError(null);
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!auth.currentUser) {
      setUser(null);
      return null;
    }
    return fetchBackendProfile();
  }, [fetchBackendProfile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        loading,
        authError,
        login,
        registerParent,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
