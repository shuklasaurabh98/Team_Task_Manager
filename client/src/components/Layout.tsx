import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function initials(name: string | undefined) {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="layout">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="logo">
            <span className="logo-mark" aria-hidden />
            <span>
              Ether<span className="logo-dot">.</span>
            </span>
          </NavLink>
          <nav className="topbar-nav">
            <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
              Dashboard
            </NavLink>
            <NavLink to="/projects" className={({ isActive }) => (isActive ? "active" : "")}>
              Projects
            </NavLink>
            <span className="user-chip">
              <span className="user-avatar" aria-hidden>
                {initials(user?.name)}
              </span>
              <span className="user-name">{user?.name}</span>
            </span>
            <button type="button" className="btn btn-ghost" onClick={logout}>
              Log out
            </button>
          </nav>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
