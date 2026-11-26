import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Smartphone, 
  Sparkles, 
  AlertCircle,
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  ArrowRight,
  ExternalLink,
  Settings
} from 'lucide-react';

export const AuthScreen: React.FC<{ onOpenAndroidModal: () => void }> = ({ onOpenAndroidModal }) => {
  const { 
    signInWithGoogle, 
    loginWithEmailPassword, 
    registerWithEmailPassword,
    loginReviewerAccount
  } = useAuth();
  
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isOperationNotAllowed, setIsOperationNotAllowed] = useState(false);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsOperationNotAllowed(false);

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    if (authMode === 'register') {
      if (!name.trim()) {
        setErrorMsg('Please provide your full name.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      if (authMode === 'register') {
        await registerWithEmailPassword(name.trim(), email.trim(), password.trim());
      } else {
        await loginWithEmailPassword(email.trim(), password.trim());
      }
    } catch (err: any) {
      console.warn("Auth error:", err?.code || err?.message);
      if (err?.code === 'auth/operation-not-allowed') {
        setIsOperationNotAllowed(true);
        setErrorMsg('Email/Password provider is not yet enabled in the Firebase Console for this project.');
      } else if (err?.code === 'auth/user-not-found' || err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
        setErrorMsg('Invalid email or password. If you do not have an account, click Create Account.');
      } else if (err?.code === 'auth/email-already-in-use') {
        setErrorMsg('An account with this email already exists. Please log in.');
      } else if (err?.code === 'auth/invalid-email') {
        setErrorMsg('Please enter a valid email address.');
      } else if (err?.code === 'auth/weak-password') {
        setErrorMsg('Password should be at least 6 characters.');
      } else {
        setErrorMsg(err?.message || 'Authentication failed. Please check credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReviewerLogin = async (reviewer: 'alex' | 'sarah') => {
    setErrorMsg('');
    setIsOperationNotAllowed(false);
    setLoading(true);
    try {
      await loginReviewerAccount(reviewer);
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        setIsOperationNotAllowed(true);
        setErrorMsg('Email/Password provider is not yet enabled in the Firebase Console for this project.');
      } else {
        setErrorMsg(err?.message || 'Failed to authenticate reviewer account.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setIsOperationNotAllowed(false);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      console.warn("Google sign-in error:", err?.code || err?.message);
      const isNetworkOrPopupError = 
        err?.code === 'auth/network-request-failed' ||
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/cancelled-popup-request' ||
        err?.message?.includes('network-request-failed') ||
        err?.message?.includes('popup');

      if (isNetworkOrPopupError && isInIframe) {
        setErrorMsg('Browser blocked the Google authentication popup inside this embedded preview iframe. Open the app in a full browser tab to log in with Google.');
      } else {
        setErrorMsg(err?.message || 'Failed to sign in with Google. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] dark:bg-[#18191a] flex flex-col justify-between selection:bg-[#1877f2] selection:text-white transition-colors">
      {/* Top Banner */}
      <div className="w-full bg-[#1877f2] text-white text-xs py-2 px-4 text-center font-medium flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5" />
        <span>FACELOOK &bull; Social Network Platform</span>
      </div>

      <div className="max-w-6xl mx-auto w-full px-4 py-8 md:py-14 flex-1 flex flex-col md:flex-row items-center justify-center gap-8 md:gap-14">
        {/* Left Side: Brand & Product Info */}
        <div className="flex-1 text-center md:text-left space-y-4 max-w-lg">
          <div className="flex items-center justify-center md:justify-start gap-2.5">
            <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#1877f2] to-[#0052cc] flex items-center justify-center text-white font-black text-3xl shadow-md">
              f
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#1877f2]">
              facelook
            </h1>
          </div>

          <p className="text-xl md:text-2xl font-normal text-gray-800 dark:text-gray-200 leading-snug">
            Connect with friends, watch short video Reels, and share life moments in real time.
          </p>

          {/* Reviewer Accounts Panel */}
          <div className="pt-2 p-4 bg-white/80 dark:bg-[#242526]/80 rounded-2xl border border-gray-200 dark:border-[#393a3b] space-y-2.5">
            <div className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Reviewer Test Accounts
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Log in with real Firebase credentials:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleReviewerLogin('alex')}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900 text-[#1877f2] dark:text-blue-300 rounded-lg text-xs font-semibold border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
              >
                <span>Alex Rivera</span>
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleReviewerLogin('sarah')}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900 text-purple-600 dark:text-purple-300 rounded-lg text-xs font-semibold border border-purple-200 dark:border-purple-800 transition-colors cursor-pointer"
              >
                <span>Sarah Chen</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Auth Form Card */}
        <div className="w-full max-w-md">
          <div className="bg-white dark:bg-[#242526] rounded-2xl shadow-xl p-6 sm:p-8 border border-gray-100 dark:border-[#393a3b] space-y-4">
            
            {/* Tabs for Login vs Register */}
            <div className="flex bg-gray-100 dark:bg-[#3a3b3c] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setErrorMsg(''); setIsOperationNotAllowed(false); }}
                className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-white dark:bg-[#242526] text-[#1877f2] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:text-gray-300'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setErrorMsg(''); setIsOperationNotAllowed(false); }}
                className={`flex-1 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-white dark:bg-[#242526] text-[#1877f2] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900 dark:text-gray-300'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Dedicated Operation Not Allowed Banner */}
            {isOperationNotAllowed && (
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-xl space-y-2 text-xs text-amber-900 dark:text-amber-200">
                <div className="font-bold flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-amber-600" />
                  <span>Action Required: Enable Email/Password</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  The Firebase project was initialized with Google Sign-In only. To use Email/Password accounts, enable it in your Firebase Console:
                </p>
                <a
                  href="https://console.firebase.google.com/project/industrial-spanner-qvxch/authentication/providers"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-white bg-amber-700 hover:bg-amber-800 px-3 py-1.5 rounded-lg text-xs transition-colors"
                >
                  <span>Open Firebase Auth Console</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <p className="text-[10px] text-amber-700 dark:text-amber-300">
                  Click Email/Password &rarr; Toggle Enable &rarr; Save.
                </p>
              </div>
            )}

            {/* General Error Notice */}
            {errorMsg && !isOperationNotAllowed && (
              <div className="p-3 text-xs bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200 rounded-xl border border-red-200 dark:border-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleEmailAuth} className="space-y-3">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Full Name
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-gray-400 absolute left-3" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Jordan Smith"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-hidden focus:border-[#1877f2]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Email Address
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3" />
                  <input
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-hidden focus:border-[#1877f2]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Password
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-hidden focus:border-[#1877f2]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Repeat password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-[#3a3b3c] border border-gray-200 dark:border-gray-600 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white focus:outline-hidden focus:border-[#1877f2]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold rounded-xl text-sm transition-all transform active:scale-98 shadow-md flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <span>{authMode === 'register' ? 'Create Account' : 'Log In'}</span>
                )}
              </button>
            </form>

            <div className="relative flex items-center justify-center my-1">
              <div className="border-t border-gray-200 dark:border-[#393a3b] w-full" />
              <span className="bg-white dark:bg-[#242526] px-3 text-[11px] text-gray-400 uppercase font-semibold">
                or
              </span>
            </div>

            {/* Google Sign In */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2.5 border border-gray-300 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c] text-gray-700 dark:text-gray-200 font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.03h3.88c2.27-2.09 3.66-5.17 3.66-9.12z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.03c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.13C3.26 21.36 7.33 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.13z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.13c.95-2.83 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            {/* Android APK Modal Button */}
            <button
              type="button"
              onClick={onOpenAndroidModal}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:text-[#1877f2] transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#1877f2]" />
              <span>Android APK Download & Setup</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full bg-white dark:bg-[#242526] border-t border-gray-200 dark:border-[#393a3b] py-6 text-center text-xs text-gray-500 dark:text-gray-400">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-center gap-4">
          <span>FACELOOK &copy; 2026</span>
          <span className="hover:underline cursor-pointer">English (US)</span>
          <span className="hover:underline cursor-pointer">Privacy</span>
          <span className="hover:underline cursor-pointer">Terms</span>
          <span className="hover:underline cursor-pointer">Reels</span>
          <span className="hover:underline cursor-pointer">Messenger</span>
          <span className="hover:underline cursor-pointer" onClick={onOpenAndroidModal}>Android APK</span>
        </div>
      </footer>
    </div>
  );
};
