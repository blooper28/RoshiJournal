import { ArrowLeft, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { JournalFooter, JournalHeader } from "@/components/JournalShell";
import { useJournal } from "@/lib/journal";

export default function AdminLogin() {
  const { isAdmin, login } = useJournal();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // After sign-in, return to the studio page that asked for it (only /admin paths: no open redirects).
  if (isAdmin) return <Navigate to={from?.startsWith("/admin") ? from : "/admin"} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    const result = await login(user, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "That owner ID or password is not recognised.");
      setPassword("");
    }
  };

  return (
    <div className="admin-app">
      <JournalHeader />
      <main className="login-page">
        <div className="login-card">
          <div className="login-icon"><LockKeyhole size={22} /></div>
          <span className="kicker">Owner's entrance</span>
          <h1>Welcome back, Roshii.</h1>
          <p>Only Roshii can sign in here. Your details are checked on the journal's server and never stored in this page.</p>
          <div className="login-audience-note" data-testid="admin-owner-only-notice">
            <span className="kicker">For the owner only</span>
            <strong>Readers do not need an account.</strong>
            <span>Choose a favourite category and enjoy the published essays from the public journal.</span>
            <Link to="/search" className="text-link" data-testid="login-reader-browse-link">Browse the journal by category <ArrowLeft size={14} className="rotate-180" /></Link>
          </div>
          <form onSubmit={onSubmit} data-testid="admin-login-form">
            <label>
              Owner ID
              <input value={user} onChange={(event) => setUser(event.target.value)} placeholder="Owner ID" autoComplete="username" autoCapitalize="none" spellCheck={false} data-testid="admin-login-user-input" />
            </label>
            <label>
              Password
              <span className="password-field">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" autoComplete="current-password" data-testid="admin-login-password-input" />
                <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} data-testid="admin-login-password-toggle">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            {error && <p className="form-error" role="alert" data-testid="admin-login-error">{error}</p>}
            <button className="button button-dark full-width" type="submit" disabled={submitting} aria-busy={submitting} data-testid="admin-login-submit-button">
              {submitting ? "Checking…" : <>Enter the studio <ArrowLeft size={15} className="rotate-180" /></>}
            </button>
          </form>
          <Link to="/" className="back-link login-back"><ArrowLeft size={15} /> Return to public journal</Link>
        </div>
      </main>
      <JournalFooter />
    </div>
  );
}
