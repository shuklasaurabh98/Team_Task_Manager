export type User = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
};

export type ProjectRole = "ADMIN" | "MEMBER";

export type ProjectSummary = {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  myRole: ProjectRole;
  taskCount: number;
  memberCount: number;
};

export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";

export type Task = {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  assigneeId: string | null;
  createdById: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: Pick<User, "id" | "email" | "name"> | null;
  createdBy: Pick<User, "id" | "email" | "name">;
};

/** Dashboard aggregates include project context */
export type TaskWithProject = Task & {
  project: { id: string; name: string };
};

export type ProjectMember = {
  id: string;
  userId: string;
  role: ProjectRole;
  joinedAt: string;
  user: Pick<User, "id" | "email" | "name">;
};

export type ProjectDetail = {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  myRole: ProjectRole | undefined;
  taskCount: number;
  members: ProjectMember[];
};
