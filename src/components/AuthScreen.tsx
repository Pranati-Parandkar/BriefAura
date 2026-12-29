import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { AuthUser } from '../types/briefaura';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
} from '../services/repository';
import { AuraMascot, LogoMark } from './PixelArt';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser, note?: string) => void;
  onBackHome: () => void;
}

type AuthTab = 'login' | 'register' | 'forgot' | 'reset';

function scorePassword(pw: string) {
  const checks = {
    length: pw.length >= 12,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score };
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  onBackHome,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Forgot / Reset state
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const pwInfo = useMemo(() => scorePassword(password), [password]);
  const resetPwInfo = useMemo(() => scorePassword(newPassword), [newPassword]);
  const strengthLabel =
    pwInfo.score <= 2 ? 'WEAK' : pwInfo.score <= 4 ? 'GOOD' : 'STRONG';
  const strengthColor =
    pwInfo.score <= 2 ? '#F52232' : pwInfo.score <= 4 ? '#FF8500' : '#A6D900';

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
    setNotice(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await loginUser({ identifier, password: loginPassword });
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await registerUser({
        fullName,
        username,
        email,
        password,
        confirmPassword,
      });
      onAuthenticated(res.user, res.verificationNote);
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const msg = await requestPasswordReset(forgotEmail);
      setNotice(msg);
    } catch (err: any) {
      setError(err?.message || 'Could not queue reset request.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await resetUserPassword(resetToken, newPassword);
      setNotice('Password updated. You can sign in now.');
      setTab('login');
    } catch (err: any) {
      setError(err?.message || 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F5] pixel-grid-bg flex flex-col">
      <header className="bg-[#111111] text-white border-b-2 border-[#111111] px-4 sm:px-8 h-14 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <LogoMark className="w-7 h-7" />
          <span className="font-pixel text-[14px] sm:text-[16px]">BRIEFAURA</span>
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="font-pixel text-[8px] flex items-center gap-1.5 hover:text-[#FFE45E] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>BACK TO HOME</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[480px] pixel-border pixel-shadow-lg bg-white overflow-hidden">
          <div className="bg-[#FFE45E] border-b-2 border-[#111111] p-5 flex items-center justify-between gap-4">
            <div>
              <p className="font-pixel text-[8px] text-[#111111] mb-1">
                PRIVATE WORKSPACE
              </p>
              <h1 className="font-pixel text-[15px] text-[#111111]">
                {tab === 'login'
                  ? 'SIGN IN'
                  : tab === 'register'
                    ? 'CREATE ACCOUNT'
                    : tab === 'forgot'
                      ? 'FORGOT PASSWORD'
                      : 'RESET PASSWORD'}
              </h1>
            </div>
            <AuraMascot className="w-12 h-12" animate={false} />
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 border-b-2 border-[#111111] font-pixel text-[9px]">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`py-3 cursor-pointer ${
                tab === 'login' ? 'bg-[#111111] text-white' : 'bg-white hover:bg-[#FAF9F5]'
              }`}
            >
              LOGIN
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`py-3 border-l-2 border-[#111111] cursor-pointer ${
                tab === 'register' ? 'bg-[#111111] text-white' : 'bg-white hover:bg-[#FAF9F5]'
              }`}
            >
              REGISTER
            </button>
          </div>

          <div className="p-6 space-y-4">
            {error && (
              <div className="pixel-border bg-[#F52232] text-white p-3 text-xs font-semibold">
                {error}
              </div>
            )}
            {notice && (
              <div className="pixel-border bg-[#C8F4F9] text-[#111111] p-3 text-xs font-semibold">
                {notice}
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    USERNAME OR EMAIL
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    PASSWORD
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full pixel-btn bg-[#A6D900] py-3 font-pixel text-[10px] cursor-pointer"
                >
                  {busy ? 'SIGNING IN...' : 'ENTER WORKSPACE'}
                </button>
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => switchTab('forgot')}
                    className="underline font-semibold hover:text-[#397BFF] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('reset')}
                    className="underline font-semibold hover:text-[#397BFF] cursor-pointer"
                  >
                    Have a reset token?
                  </button>
                </div>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    FULL NAME
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-pixel text-[8px] mb-1.5">
                      UNIQUE USERNAME
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. maya_studio"
                      className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-pixel text-[8px] mb-1.5">
                      UNIQUE EMAIL
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    STRONG PASSWORD (12+ CHARS)
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 text-sm"
                  />
                  {password.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono-tech">
                        <span>Strength: <strong>{strengthLabel}</strong></span>
                        <span>{pwInfo.score}/5 checks</span>
                      </div>
                      <div className="h-2 pixel-border bg-white overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${(pwInfo.score / 5) * 100}%`,
                            backgroundColor: strengthColor,
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[10px] text-[#444444]">
                        {[
                          [pwInfo.checks.length, '12+ chars'],
                          [pwInfo.checks.upper, 'Uppercase'],
                          [pwInfo.checks.lower, 'Lowercase'],
                          [pwInfo.checks.number, 'Number'],
                          [pwInfo.checks.special, 'Special char'],
                        ].map(([ok, label]) => (
                          <div key={String(label)} className="flex items-center gap-1">
                            {ok ? (
                              <Check className="w-3 h-3 text-[#16A34A]" />
                            ) : (
                              <X className="w-3 h-3 text-[#F52232]" />
                            )}
                            <span>{label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    CONFIRM PASSWORD
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full pixel-btn bg-[#FFE45E] py-3 font-pixel text-[10px] cursor-pointer"
                >
                  {busy ? 'CREATING ACCOUNT...' : 'CREATE PRIVATE WORKSPACE'}
                </button>
                <p className="text-[11px] text-[#555555] leading-snug">
                  Accounts are stored with salted strong password hashing and case-insensitive unique username/email checks.
                </p>
              </form>
            )}

            {tab === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    ACCOUNT EMAIL
                  </label>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full pixel-btn bg-[#C8F4F9] py-3 font-pixel text-[10px] cursor-pointer"
                >
                  {busy ? 'SENDING...' : 'REQUEST RESET LINK'}
                </button>
              </form>
            )}

            {tab === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    RESET TOKEN
                  </label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm font-mono-tech"
                  />
                </div>
                <div>
                  <label className="block font-pixel text-[8px] mb-1.5">
                    NEW PASSWORD (12+ CHARS)
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pixel-border bg-[#FAF9F5] px-3 py-2.5 text-sm"
                  />
                  {newPassword.length > 0 && (
                    <div className="mt-2 h-2 pixel-border bg-white overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${(resetPwInfo.score / 5) * 100}%`,
                          backgroundColor:
                            resetPwInfo.score <= 2 ? '#F52232' : resetPwInfo.score <= 4 ? '#FF8500' : '#A6D900',
                        }}
                      />
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full pixel-btn bg-[#A6D900] py-3 font-pixel text-[10px] cursor-pointer"
                >
                  {busy ? 'UPDATING...' : 'UPDATE PASSWORD'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
