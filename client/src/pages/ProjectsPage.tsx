import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import type { ProjectSummary } from "../types";

export function ProjectsPage() {
  const { token } = useAuth();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function load() {
    if (!token) return;
    const res = await api<{ projects: ProjectSummary[] }>("/api/projects", { token });
    setProjects(res.projects);
  }

  useEffect(() => {
    void load().catch((e) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [token]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setPending(true);
    try {
      await api("/api/projects", {
        method: "POST",
        token,
        body: JSON.stringify({ name, description: description || null }),
      });
      setName("");
      setDescription("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create project");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Workspace</p>
        <h1>Projects</h1>
        <p className="sub lead">
          Spin up a space for a team. You start as admin—invite collaborators by email when you are ready.
        </p>
      </header>

      <div className="card">
        <h2 className="card-title">New project</h2>
        {error ? <p className="error-banner" style={{ marginBottom: "1rem" }}>{error}</p> : null}
        <form className="form" onSubmit={onCreate} style={{ maxWidth: "100%" }}>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
          </label>
          <label>
            Description <span className="label-hint">Optional — shown on the project page</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Creating…" : "Create project"}
          </button>
        </form>
      </div>

      <h2>Your teams</h2>
      {projects.length === 0 ? (
        <p className="empty">No projects yet. Create one above.</p>
      ) : (
        <div className="card-list">
          {projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="row-link">
              <div className="row-link-top">
                <div className="title">{p.name}</div>
                <span className={`badge ${p.myRole === "ADMIN" ? "admin" : ""}`}>{p.myRole}</span>
              </div>
              <div className="stat-strip">
                <div className="stat-pill">
                  <span className="stat-num">{p.memberCount}</span>
                  <span className="stat-lbl">Members</span>
                </div>
                <div className="stat-pill">
                  <span className="stat-num">{p.taskCount}</span>
                  <span className="stat-lbl">Tasks</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
