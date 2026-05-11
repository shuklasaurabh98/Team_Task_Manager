import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import type { ProjectDetail, ProjectMember, Task, TaskStatus } from "../types";

type Tab = "tasks" | "members" | "settings";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [tab, setTab] = useState<Tab>("tasks");
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [settingsName, setSettingsName] = useState("");
  const [settingsDesc, setSettingsDesc] = useState("");

  const loadProject = useCallback(async () => {
    if (!token || !projectId) return;
    const res = await api<{ project: ProjectDetail | null }>(`/api/projects/${projectId}`, { token });
    if (!res.project) {
      setError("Project not found");
      return;
    }
    setProject(res.project);
    setSettingsName(res.project.name);
    setSettingsDesc(res.project.description ?? "");
  }, [token, projectId]);

  const loadTasks = useCallback(async () => {
    if (!token || !projectId) return;
    const res = await api<{ tasks: Task[] }>(`/api/projects/${projectId}/tasks`, { token });
    setTasks(res.tasks);
  }, [token, projectId]);

  useEffect(() => {
    if (!projectId || !token) return;
    setError(null);
    void Promise.all([loadProject(), loadTasks()]).catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load")
    );
  }, [projectId, token, loadProject, loadTasks]);

  const isAdmin = project?.myRole === "ADMIN";

  async function addMember(e: FormEvent) {
    e.preventDefault();
    if (!token || !projectId) return;
    setError(null);
    try {
      await api(`/api/projects/${projectId}/members`, {
        method: "POST",
        token,
        body: JSON.stringify({ email: memberEmail, role: memberRole }),
      });
      setMemberEmail("");
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add member");
    }
  }

  async function removeMember(member: ProjectMember) {
    if (!token || !projectId) return;
    if (!confirm(`Remove ${member.user.name} from this project?`)) return;
    setError(null);
    try {
      await api(`/api/projects/${projectId}/members/${member.id}`, { method: "DELETE", token });
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove");
    }
  }

  async function changeMemberRole(member: ProjectMember, role: "ADMIN" | "MEMBER") {
    if (!token || !projectId) return;
    setError(null);
    try {
      await api(`/api/projects/${projectId}/members/${member.id}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ role }),
      });
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update role");
    }
  }

  async function createTask(e: FormEvent) {
    e.preventDefault();
    if (!token || !projectId) return;
    setError(null);
    const body: Record<string, unknown> = {
      title: taskTitle,
      description: taskDesc || null,
    };
    if (taskDue) body.dueDate = new Date(taskDue).toISOString();
    if (taskAssignee) body.assigneeId = taskAssignee;
    try {
      await api(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        token,
        body: JSON.stringify(body),
      });
      setTaskTitle("");
      setTaskDesc("");
      setTaskDue("");
      setTaskAssignee("");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task");
    }
  }

  async function updateTaskStatus(task: Task, status: TaskStatus) {
    if (!token || !projectId) return;
    setError(null);
    try {
      await api(`/api/projects/${projectId}/tasks/${task.id}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ status }),
      });
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update");
    }
  }

  async function deleteTask(task: Task) {
    if (!token || !projectId) return;
    if (!confirm(`Delete task “${task.title}”?`)) return;
    setError(null);
    try {
      await api(`/api/projects/${projectId}/tasks/${task.id}`, { method: "DELETE", token });
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!token || !projectId) return;
    setError(null);
    try {
      await api(`/api/projects/${projectId}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ name: settingsName, description: settingsDesc || null }),
      });
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  }

  async function deleteProject() {
    if (!token || !projectId) return;
    if (!confirm("Delete this project and all tasks? This cannot be undone.")) return;
    try {
      await api(`/api/projects/${projectId}`, { method: "DELETE", token });
      navigate("/projects");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  if (!projectId) return null;
  if (error && !project) return <p className="error-banner">{error}</p>;
  if (!project) {
    return (
      <div className="page-head">
        <Link className="link-back" to="/projects">
          ← Back to projects
        </Link>
        <div className="loading-inline">
          <div className="spinner" aria-hidden />
          <p className="sub" style={{ margin: 0 }}>
            Loading project…
          </p>
        </div>
      </div>
    );
  }

  const now = Date.now();
  const memberOptions =
    project.members?.map((m) => (
      <option key={m.userId} value={m.userId}>
        {m.user.name} ({m.user.email})
      </option>
    )) ?? [];

  return (
    <>
      <header className="page-head">
        <Link className="link-back" to="/projects">
          ← Back to projects
        </Link>
        <p className="eyebrow">Project</p>
        <h1>{project.name}</h1>
        <p className="sub lead" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
          <span>{project.description || "No description yet."}</span>
          <span className={`badge ${isAdmin ? "admin" : ""}`}>{project.myRole}</span>
        </p>
      </header>
      {error ? <p className="error-banner">{error}</p> : null}

      <div className="tabs">
        <button type="button" className={tab === "tasks" ? "active" : ""} onClick={() => setTab("tasks")}>
          Tasks
        </button>
        <button
          type="button"
          className={tab === "members" ? "active" : ""}
          onClick={() => setTab("members")}
        >
          Team
        </button>
        {isAdmin ? (
          <button
            type="button"
            className={tab === "settings" ? "active" : ""}
            onClick={() => setTab("settings")}
          >
            Settings
          </button>
        ) : null}
      </div>

      {tab === "tasks" ? (
        <>
          <div className="card">
            <h2 className="card-title">New task</h2>
            <form className="form" onSubmit={createTask} style={{ maxWidth: "100%" }}>
              <label>
                Title
                <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required />
              </label>
              <label>
                Description
                <textarea value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} />
              </label>
              <div className="grid-2">
                <label>
                  Due
                  <input type="datetime-local" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
                </label>
                <label>
                  Assignee
                  <select value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)}>
                    <option value="">Unassigned</option>
                    {isAdmin
                      ? memberOptions
                      : user && <option value={user.id}>Me ({user.name})</option>}
                  </select>
                </label>
              </div>
              {!isAdmin ? (
                <p className="hint">
                  Members can assign new tasks only to themselves. Admins can assign anyone on the team.
                </p>
              ) : null}
              <button type="submit" className="btn btn-primary">
                Add task
              </button>
            </form>
          </div>

          <h2>All tasks ({tasks.length})</h2>
          {tasks.length === 0 ? (
            <p className="empty">No tasks yet.</p>
          ) : (
            <div className="card-list">
              {tasks.map((t) => {
                const overdue = !!(t.dueDate && new Date(t.dueDate).getTime() < now && t.status !== "DONE");
                return (
                  <div key={t.id} className={`task-item ${overdue ? "overdue" : ""}`}>
                    <div className="task-head">
                      <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.02rem" }}>{t.title}</strong>
                      <span className={`badge ${overdue ? "overdue" : t.status.toLowerCase()}`}>
                        {overdue ? "OVERDUE" : t.status.replace("_", " ")}
                      </span>
                    </div>
                    {t.description ? <p className="hint" style={{ margin: 0 }}>{t.description}</p> : null}
                    <div className="meta inline" style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                      <span>By {t.createdBy.name}</span>
                      {t.assignee ? <span>· Assigned {t.assignee.name}</span> : <span>· Unassigned</span>}
                      <span>· Due {formatDate(t.dueDate)}</span>
                    </div>
                    <div className="task-actions">
                      <label className="row">
                        <span>Status</span>
                        <select
                          value={t.status}
                          onChange={(e) => void updateTaskStatus(t, e.target.value as TaskStatus)}
                        >
                          <option value="TODO">Todo</option>
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="DONE">Done</option>
                        </select>
                      </label>
                      {(isAdmin || t.createdById === user?.id) && (
                        <button type="button" className="btn btn-danger" onClick={() => void deleteTask(t)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : null}

      {tab === "members" ? (
        <div className="card">
          <h2 className="card-title">Team members</h2>
          {isAdmin ? (
            <form className="form" onSubmit={addMember} style={{ maxWidth: "100%", marginBottom: "1.5rem" }}>
              <p className="hint" style={{ marginTop: 0 }}>
                Invite an existing user by the email they used to register.
              </p>
              <div className="grid-2">
                <label>
                  Email
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Role
                  <select value={memberRole} onChange={(e) => setMemberRole(e.target.value as "ADMIN" | "MEMBER")}>
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="btn btn-primary">
                Add to project
              </button>
            </form>
          ) : (
            <p className="empty" style={{ marginBottom: "1rem" }}>
              Only admins can add or remove members.
            </p>
          )}
          <div className={`member-table ${isAdmin ? "member-table--admin" : ""}`}>
            <div className="member-table-scroll">
              <div className="member-table-head" role="row">
                <span>Name</span>
                <span>Email</span>
                <span>Role</span>
                {isAdmin ? <span>Actions</span> : null}
              </div>
              <ul className="member-list">
                {project.members.map((m) => (
                  <li key={m.id} className="member-row" role="row">
                    <div className="member-col-name">{m.user.name}</div>
                    <div className="member-col-email">{m.user.email}</div>
                    <div className="member-col-role">
                      <span className={`badge ${m.role === "ADMIN" ? "admin" : ""}`}>{m.role}</span>
                    </div>
                    {isAdmin ? (
                      <div className="member-col-actions">
                        <div className="inline">
                          <select
                            value={m.role}
                            onChange={(e) => void changeMemberRole(m, e.target.value as "ADMIN" | "MEMBER")}
                          >
                            <option value="MEMBER">Member</option>
                            <option value="ADMIN">Admin</option>
                          </select>
                          <button type="button" className="btn btn-ghost" onClick={() => void removeMember(m)}>
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "settings" && isAdmin ? (
        <div className="card">
          <h2 className="card-title">Project settings</h2>
          <form className="form" onSubmit={saveSettings} style={{ maxWidth: "100%" }}>
            <label>
              Name
              <input value={settingsName} onChange={(e) => setSettingsName(e.target.value)} required />
            </label>
            <label>
              Description
              <textarea value={settingsDesc} onChange={(e) => setSettingsDesc(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-primary">
              Save changes
            </button>
          </form>
          <hr className="divider" />
          <div className="danger-zone">
            <h2>Danger zone</h2>
            <p className="hint" style={{ marginBottom: "1rem" }}>
              Permanently delete this project and all of its tasks. This cannot be undone.
            </p>
            <button type="button" className="btn btn-danger" onClick={() => void deleteProject()}>
              Delete project
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
