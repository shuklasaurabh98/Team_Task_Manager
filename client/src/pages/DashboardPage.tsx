import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import type { TaskWithProject } from "../types";

type DashboardData = {
  projects: Array<{
    id: string;
    name: string;
    myRole: string;
    taskCounts: { TODO: number; IN_PROGRESS: number; DONE: number; overdue: number };
    overdueTaskCount: number;
  }>;
  myOpenTasks: TaskWithProject[];
  overdueTasks: TaskWithProject[];
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function DashboardPage() {
  const { token } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api<DashboardData>("/api/dashboard", { token });
        if (!cancelled) setData(res);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (error) return <p className="error-banner">{error}</p>;
  if (!data) {
    return (
      <div className="page-head">
        <p className="eyebrow">Overview</p>
        <h1>Dashboard</h1>
        <div className="skeleton-block" style={{ maxWidth: 480, marginTop: "1.5rem" }}>
          <div className="skeleton" style={{ width: "100%" }} />
          <div className="skeleton" style={{ width: "88%" }} />
          <div className="skeleton" style={{ width: "72%" }} />
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Overview</p>
        <h1>Dashboard</h1>
        <p className="sub lead">Tasks, status, and overdue work across your projects.</p>
      </header>

      <h2>Your projects</h2>
      {data.projects.length === 0 ? (
        <p className="empty">
          You are not in any project yet.{" "}
          <Link to="/projects">Create a project</Link> to get started.
        </p>
      ) : (
        <div className="card-list">
          {data.projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="row-link">
              <div className="row-link-top">
                <div className="title">{p.name}</div>
                <span className={`badge ${p.myRole === "ADMIN" ? "admin" : ""}`}>{p.myRole}</span>
              </div>
              <div className="stat-strip">
                <div className="stat-pill">
                  <span className="stat-num">{p.taskCounts.TODO}</span>
                  <span className="stat-lbl">Todo</span>
                </div>
                <div className="stat-pill">
                  <span className="stat-num">{p.taskCounts.IN_PROGRESS}</span>
                  <span className="stat-lbl">Active</span>
                </div>
                <div className="stat-pill">
                  <span className="stat-num">{p.taskCounts.DONE}</span>
                  <span className="stat-lbl">Done</span>
                </div>
                <div className="stat-pill">
                  <span className="stat-num">{p.overdueTaskCount}</span>
                  <span className="stat-lbl">Overdue</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <h2>My open assignments</h2>
      {data.myOpenTasks.length === 0 ? (
        <p className="empty">No open tasks assigned to you.</p>
      ) : (
        <div className="card-list">
          {data.myOpenTasks.map((t) => (
            <div key={t.id} className="task-item">
              <div className="task-head">
                <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.02rem" }}>{t.title}</strong>
                <span className={`badge ${t.status.toLowerCase()}`}>{t.status.replace("_", " ")}</span>
              </div>
              <div className="meta" style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                <Link to={`/projects/${t.projectId}`}>{t.project.name}</Link>
                {" · Due "}
                {formatDate(t.dueDate)}
              </div>
            </div>
          ))}
        </div>
      )}

      <h2>Overdue (all projects)</h2>
      {data.overdueTasks.length === 0 ? (
        <p className="empty">Nothing overdue. Nice work.</p>
      ) : (
        <div className="card-list">
          {data.overdueTasks.map((t) => (
            <div key={t.id} className="task-item overdue">
              <div className="task-head">
                <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.02rem" }}>{t.title}</strong>
                <span className="badge overdue">Overdue</span>
              </div>
              <div className="meta" style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                <Link to={`/projects/${t.projectId}`}>{t.project.name}</Link>
                {t.assignee ? ` · ${t.assignee.name}` : ""}
                {" · Was due "}
                {formatDate(t.dueDate)}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
