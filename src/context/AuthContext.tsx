import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut as fbSignOut
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  onSnapshot 
} from 'firebase/firestore';
import { auth, db, googleProvider, testFirestoreConnection } from '../lib/firebase';
import { UserProfile } from '../types';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  registerWithEmailPassword: (name: string, email: string, pass: string) => Promise<void>;
  loginWithEmailPassword: (email: string, pass: string) => Promise<void>;
  loginReviewerAccount: (account: 'alex' | 'sarah') => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfileData: (data: Partial<UserProfile>) => Promise<void>;
}

const REVIEWER_ACCOUNTS = {
  alex: {
    name: 'Alex Rivera',
    email: 'alex@facelook.app',
    pass: 'AlexFacelook2026!',
    work: 'Software Architect',
    education: 'Tech Institute',
    location: 'San Francisco, CA',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
    cover: 'https://images.unsplash.com/photo-1707343843437-caacff5cfa74?w=1400&auto=format&fit=crop&q=80',
    bio: 'Software engineer building modern social experiences on FACELOOK.'
  },
  sarah: {
    name: 'Sarah Chen',
    email: 'sarah@facelook.app',
    pass: 'SarahFacelook2026!',
    work: 'Product Designer',
    education: 'Stanford University',
    location: 'San Jose, CA',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
    cover: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=1400&auto=format&fit=crop&q=80',
    bio: 'Product designer passionate about real-time collaborative web applications.'
  }
};

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  profile: null,
  loading: true,
  registerWithEmailPassword: async () => {},
  loginWithEmailPassword: async () => {},
  loginReviewerAccount: async () => {},
  signInWithGoogle: async () => {},
  signInWithGoogleRedirect: async () => {},
  logout: async () => {},
  updateProfileData: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    try {
      const cached = localStorage.getItem('facelook_cached_profile');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Initialize Firestore connection check
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Check redirect results on mount
  useEffect(() => {
    getRedirectResult(auth).then((result) => {
      if (result?.user) {
        setCurrentUser(result.user);
      }
    }).catch((err) => {
      console.warn("Redirect result check:", err?.code || err);
    });
  }, []);

  // Save profile to local storage whenever it changes
  useEffect(() => {
    if (profile) {
      try {
        localStorage.setItem('facelook_cached_profile', JSON.stringify(profile));
      } catch {}
    } else {
      localStorage.removeItem('facelook_cached_profile');
    }
  }, [profile]);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        
        try {
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            const defaultAvatar = user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`;
            const initialProfile: UserProfile = {
              id: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'FACELOOK Member',
              email: user.email || '',
              avatarUrl: defaultAvatar,
              coverUrl: 'https://images.unsplash.com/photo-1707343843437-caacff5cfa74?w=1400&auto=format&fit=crop&q=80',
              bio: 'Connecting with friends and sharing moments on FACELOOK.',
              work: 'Digital Creator',
              education: 'Stanford Alumni',
              location: 'San Francisco, CA',
              relationshipStatus: 'Single',
              website: 'https://facelook.app',
              friendsCount: 0,
              followersCount: 0,
              followingCount: 0,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await setDoc(userRef, initialProfile);
            setProfile(initialProfile);
          } else {
            setProfile(userSnap.data() as UserProfile);
          }

          // Live sync for profile updates
          unsubscribeProfile = onSnapshot(userRef, (snapshot) => {
            if (snapshot.exists()) {
              setProfile(snapshot.data() as UserProfile);
            }
          }, (err) => {
            console.warn("Profile sync listener:", err?.message);
          });
        } catch (error) {
          console.warn("Error loading user profile:", error);
        }
      } else {
        setProfile(null);
        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = null;
        }
      }
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const registerWithEmailPassword = async (name: string, email: string, pass: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(cred.user, { displayName: name });
    const userRef = doc(db, 'users', cred.user.uid);
    const initialProfile: UserProfile = {
      id: cred.user.uid,
      name,
      email,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cred.user.uid}`,
      coverUrl: 'https://images.unsplash.com/photo-1707343843437-caacff5cfa74?w=1400&auto=format&fit=crop&q=80',
      bio: 'New FACELOOK member! Excited to connect.',
      work: 'Creator',
      education: 'Member',
      location: 'Global',
      relationshipStatus: 'Single',
      website: '',
      friendsCount: 0,
      followersCount: 0,
      followingCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(userRef, initialProfile);
    setProfile(initialProfile);
    setCurrentUser(cred.user);
  };

  const loginWithEmailPassword = async (email: string, pass: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    setCurrentUser(cred.user);
  };

  // Reviewer account sign-in using the exact same real Firebase Authentication email/password flow
  const loginReviewerAccount = async (account: 'alex' | 'sarah') => {
    const target = REVIEWER_ACCOUNTS[account];
    try {
      // First attempt to sign in with existing real Firebase credentials
      const cred = await signInWithEmailAndPassword(auth, target.email, target.pass);
      setCurrentUser(cred.user);
    } catch (err: any) {
      if (err?.code === 'auth/user-not-found' || err?.code === 'auth/invalid-credential') {
        // Create new real Firebase user
        const cred = await createUserWithEmailAndPassword(auth, target.email, target.pass);
        await updateProfile(cred.user, { displayName: target.name });
        const userRef = doc(db, 'users', cred.user.uid);
        const newProf: UserProfile = {
          id: cred.user.uid,
          name: target.name,
          email: target.email,
          avatarUrl: target.avatar,
          coverUrl: target.cover,
          bio: target.bio,
          work: target.work,
          education: target.education,
          location: target.location,
          relationshipStatus: 'Single',
          website: 'https://facelook.app',
          friendsCount: 0,
          followersCount: 0,
          followingCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await setDoc(userRef, newProf);
        setProfile(newProf);
        setCurrentUser(cred.user);
      } else {
        throw err;
      }
    }
  };

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.warn('Google Sign In Error:', error?.code || error?.message);
      throw error;
    }
  };

  const signInWithGoogleRedirect = async () => {
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error: any) {
      console.warn('Google Redirect Sign In Error:', error?.code || error?.message);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await fbSignOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
    setProfile(null);
    setCurrentUser(null);
    localStorage.removeItem('facelook_cached_profile');
  };

  const updateProfileData = async (data: Partial<UserProfile>) => {
    if (!currentUser) return;
    const userRef = doc(db, 'users', currentUser.uid);
    const updated = {
      ...data,
      id: currentUser.uid,
      updatedAt: new Date().toISOString(),
    };
    try {
      await updateDoc(userRef, updated);
      setProfile((prev) => prev ? { ...prev, ...updated } : null);
    } catch (error) {
      console.error("Error updating profile in Firestore:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        profile,
        loading,
        registerWithEmailPassword,
        loginWithEmailPassword,
        loginReviewerAccount,
        signInWithGoogle,
        signInWithGoogleRedirect,
        logout,
        updateProfileData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
