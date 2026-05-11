import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { token, login } = useAuth();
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
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand" aria-hidden>
        <div className="auth-brand-inner">
          <h2>Ship work with clarity.</h2>
          <p>Projects, roles, tasks, and a live picture of what is due—without the noise.</p>
        </div>
      </aside>
      <div className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">Welcome back</p>
          <h1>Sign in</h1>
          <p className="lead" style={{ marginBottom: "1.35rem" }}>
            Pick up where you left off on your teams and tasks.
          </p>
          {error ? <p className="error-banner">{error}</p> : null}
          <form className="form" onSubmit={onSubmit} style={{ maxWidth: "100%" }}>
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
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="auth-footer">
            No account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
