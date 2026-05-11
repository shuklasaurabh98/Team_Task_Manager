import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function RegisterPage() {
  const { token, register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (token) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await register(email, password, name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand" aria-hidden>
        <div className="auth-brand-inner">
          <h2>Built for small teams.</h2>
          <p>Admins steer the ship; members stay focused. Invite by email when you are ready.</p>
        </div>
      </aside>
      <div className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">Get started</p>
          <h1>Create account</h1>
          <p className="lead" style={{ marginBottom: "1.35rem" }}>
            One workspace for projects, assignments, and deadlines.
          </p>
          {error ? <p className="error-banner">{error}</p> : null}
          <form className="form" onSubmit={onSubmit} style={{ maxWidth: "100%" }}>
            <label>
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={1} />
            </label>
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <span className="label-hint">At least 8 characters</span>
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Creating…" : "Sign up"}
            </button>
          </form>
          <p className="auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
