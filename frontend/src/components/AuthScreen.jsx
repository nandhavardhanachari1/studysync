import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, BookOpen, Check, CheckCircle2, Chrome, Eye, EyeOff,
  GraduationCap, LockKeyhole, Mail, Phone, ShieldCheck, Sparkles,
  UserRound, Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth, googleProvider } from '../firebase';
import {
  RecaptchaVerifier,
  signInWithPopup,
  signInWithPhoneNumber
} from 'firebase/auth';
import './AuthScreen.css';

export default function AuthScreen() {
  const { login, register, firebaseLogin } = useAuth();
  const [mode, setMode] = useState('login');
  const [method, setMethod] = useState('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const recaptchaRef = useRef(null);

  useEffect(() => () => recaptchaRef.current?.clear(), []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setConfirmation(null);
    setOtp('');
  }

  function switchMethod(nextMethod) {
    setMethod(nextMethod);
    setError('');
    setConfirmation(null);
    setOtp('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not connect to server. Check the backend.');
    } finally {
      setBusy(false);
    }
  }

  async function googleLogin() {
    setError('');
    setBusy(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      await firebaseLogin(idToken);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Google login failed.');
    } finally {
      setBusy(false);
    }
  }

  async function sendOTP(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!phone.trim().startsWith('+')) {
        throw new Error('Enter your phone number with country code, for example +91XXXXXXXXXX.');
      }
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', { size: 'invisible' });
      }
      const result = await signInWithPhoneNumber(auth, phone.trim(), recaptchaRef.current);
      setConfirmation(result);
    } catch (err) {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
      setError(err.message || 'Could not send OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOTP(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!confirmation) throw new Error('Please request an OTP first.');
      const result = await confirmation.confirm(otp.trim());
      const idToken = await result.user.getIdToken();
      await firebaseLogin(idToken);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'OTP verification failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <section className="auth-layout">
        <aside className="auth-showcase">
          <div className="showcase-topline">
            <div className="showcase-brand-mark"><svg viewBox="0 0 48 48" width="30" height="30" fill="none" aria-hidden="true"><defs><linearGradient id="ssLogo" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#A78BFA"/><stop offset="1" stopColor="#38BDF8"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="14" fill="url(#ssLogo)"/><path d="M12 15.5c5-2 9-1 12 2v17c-3-3-7-4-12-2v-17Z" stroke="white" strokeWidth="2.4" strokeLinejoin="round"/><path d="M36 15.5c-5-2-9-1-12 2v17c3-3 7-4 12-2v-17Z" stroke="white" strokeWidth="2.4" strokeLinejoin="round"/><path d="m29 25 3 3 6-7" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
            <span>StudySync</span>
            <span className="brand-pill">STUDY SMARTER</span>
          </div>

          <div className="showcase-copy">
            <div className="showcase-kicker"><Sparkles size={14} /> YOUR PERSONAL STUDY SPACE</div>
            <h1>Make every<br />study session <span>count.</span></h1>
            <p>Bring your tasks, goals, and daily progress together. Build better habits, one focused session at a time.</p>
          </div>

          <div className="showcase-preview" aria-label="StudySync productivity preview">
            <div className="preview-window">
              <div className="preview-window-head">
                <div className="preview-dots"><i /><i /><i /></div>
                <span>YOUR WEEKLY OVERVIEW</span>
                <span className="preview-live"><i /> LIVE</span>
              </div>
              <div className="preview-content">
                <div className="preview-greeting">
                  <div><small>MONDAY, 9:41 AM</small><strong>Keep your momentum.</strong></div>
                  <div className="preview-avatar"><GraduationCap size={18} /></div>
                </div>
                <div className="preview-stats">
                  <div className="preview-stat"><span>Tasks completed</span><strong>18 <small>/ 24</small></strong><div className="preview-progress"><i /></div></div>
                  <div className="preview-stat"><span>Weekly focus</span><strong>12.5 <small>hrs</small></strong><div className="preview-bars"><i /><i /><i /><i /><i /><i /><i /></div></div>
                </div>
                <div className="preview-task-head"><span>UP NEXT</span><span>VIEW ALL <ArrowRight size={11} /></span></div>
                <div className="preview-task"><span className="preview-check"><Check size={12} /></span><div><strong>Review data structures</strong><small>Computer Science · Today</small></div><span className="preview-tag">IN PROGRESS</span></div>
                <div className="preview-task"><span className="preview-empty-check" /><div><strong>Complete project notes</strong><small>Personal · Tomorrow</small></div><span className="preview-tag preview-tag-muted">UPCOMING</span></div>
              </div>
            </div>
            <div className="floating-note"><span className="floating-note-icon"><Zap size={15} fill="currentColor" /></span><div><strong>You're on a roll!</strong><small>Keep your streak going</small></div></div>
          </div>

          <div className="showcase-footer">
            <div className="showcase-benefits"><span><CheckCircle2 size={14} /> Stay organized</span><span><CheckCircle2 size={14} /> Track progress</span><span><CheckCircle2 size={14} /> Reach your goals</span></div>
            <span className="showcase-copyright">© {new Date().getFullYear()} StudySync</span>
          </div>
        </aside>

        <section className="auth-panel">
          <div className="auth-panel-inner">
            <div className="mobile-brand"><div className="showcase-brand-mark"><svg viewBox="0 0 48 48" width="28" height="28" fill="none" aria-hidden="true"><defs><linearGradient id="ssLogoMobile" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#A78BFA"/><stop offset="1" stopColor="#38BDF8"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="14" fill="url(#ssLogoMobile)"/><path d="M12 15.5c5-2 9-1 12 2v17c-3-3-7-4-12-2v-17Z" stroke="white" strokeWidth="2.4" strokeLinejoin="round"/><path d="M36 15.5c-5-2-9-1-12 2v17c3-3 7-4 12-2v-17Z" stroke="white" strokeWidth="2.4" strokeLinejoin="round"/><path d="m29 25 3 3 6-7" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div><span>StudySync</span></div>
            <div className="auth-heading">
              <div className="auth-heading-icon"><ShieldCheck size={19} /></div>
              <div className="auth-overline">YOUR LEARNING JOURNEY</div>
              <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
              <p>{mode === 'login' ? 'Sign in to pick up where you left off.' : 'Start building a more productive study routine.'}</p>
            </div>

            <div className="auth-method-tabs" role="tablist" aria-label="Sign in method">
              <button type="button" role="tab" aria-selected={method === 'email'} className={method === 'email' ? 'active' : ''} onClick={() => switchMethod('email')}><Mail size={15} /> Email</button>
              <button type="button" role="tab" aria-selected={method === 'phone'} className={method === 'phone' ? 'active' : ''} onClick={() => switchMethod('phone')}><Phone size={15} /> Phone OTP</button>
            </div>

            {method === 'email' && (
              <form onSubmit={submit} className="auth-form">
                {mode === 'register' && <label className="auth-field"><span>Full name</span><div className="auth-input-wrap"><UserRound size={17} /><input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Enter your full name" required maxLength="60" /></div></label>}
                <label className="auth-field"><span>Email address</span><div className="auth-input-wrap"><Mail size={17} /><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></div></label>
                <label className="auth-field"><span>Password</span><div className="auth-input-wrap"><LockKeyhole size={17} /><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required minLength="8" /><button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button className="auth-submit" type="submit" disabled={busy}>{busy ? <><span className="auth-spinner" /> Please wait...</> : <>{mode === 'login' ? 'Sign in to StudySync' : 'Create account'} <ArrowRight size={17} /></>}</button>
              </form>
            )}

            {method === 'phone' && (
              <form onSubmit={confirmation ? verifyOTP : sendOTP} className="auth-form">
                <label className="auth-field"><span>Phone number</span><div className="auth-input-wrap"><Phone size={17} /><input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91XXXXXXXXXX" required disabled={!!confirmation} /></div><small className="auth-field-hint">Include your country code, for example +91.</small></label>
                {confirmation && <label className="auth-field"><span>Verification code</span><div className="auth-input-wrap"><ShieldCheck size={17} /><input type="text" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value)} placeholder="Enter the OTP" required /></div></label>}
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button className="auth-submit" type="submit" disabled={busy}>{busy ? <><span className="auth-spinner" /> Please wait...</> : <>{confirmation ? 'Verify and continue' : 'Send verification code'} <ArrowRight size={17} /></>}</button>
                {confirmation && <button type="button" className="auth-text-button" onClick={() => { setConfirmation(null); setOtp(''); setError(''); }}>Use a different phone number</button>}
              </form>
            )}

            <div id="recaptcha-container" />
            <div className="auth-divider"><span /> <small>OR CONTINUE WITH</small> <span /></div>
            <button type="button" className="auth-google" onClick={googleLogin} disabled={busy}><svg viewBox="0 0 48 48" width="21" height="21" aria-hidden="true">
  <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2l6.6 5.1c3.9-3.6 6.1-8.9 6.1-15Z"/>
  <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4l-6.8 5.2A20 20 0 0 0 24 44Z"/>
  <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7l-6.8-5.2a20 20 0 0 0 0 17.4l6.8-5.2Z"/>
  <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15.3l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"/>
</svg><span>Continue with Google</span></button>
            <p className="auth-switch-copy">{mode === 'login' ? "Don't have an account?" : 'Already have an account?'} <button type="button" onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create one' : 'Sign in'}</button></p>
            <div className="auth-security"><ShieldCheck size={14} /><span>Your account and data are protected.</span></div>
          </div>
        </section>
      </section>
    </main>
  );
}


