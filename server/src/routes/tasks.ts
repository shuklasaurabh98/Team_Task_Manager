import { Router, type Response } from "express";
import { prisma } from "../lib/prisma.js";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { getProjectAccess, requireProjectMember } from "../services/projectAccess.js";
import { asStringParam } from "../util/routeParams.js";
import { createTaskSchema, updateTaskSchema } from "../validators/schemas.js";

function projectIdOr400(req: AuthedRequest, res: Response): string | undefined {
  const id = asStringParam(req.params.projectId);
  if (!id) {
    res.status(400).json({ error: "Invalid project id" });
    return undefined;
  }
  return id;
}

function taskIdOr400(req: AuthedRequest, res: Response): string | undefined {
  const id = asStringParam(req.params.taskId);
  if (!id) {
    res.status(400).json({ error: "Invalid task id" });
    return undefined;
  }
  return id;
}

export const tasksRouter = Router({ mergeParams: true });
tasksRouter.use(requireAuth);

async function assertAssigneeInProject(projectId: string, assigneeId: string | null | undefined) {
  if (assigneeId == null) return;
  const m = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: assigneeId } },
  });
  if (!m) {
    const err = new Error("ASSIGNEE_NOT_MEMBER") as Error & { status: number };
    err.status = 400;
    throw err;
  }
}

tasksRouter.get("/", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  if (!projectId) return;
  try {
    await requireProjectMember(req.userId!, projectId);
  } catch (e) {
    const err = e as { status?: number };
    res.status(err.status ?? 500).json({ error: "Forbidden" });
    return;
  }
  const tasks = await prisma.task.findMany({
    where: { projectId },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    include: {
      assignee: { select: { id: true, email: true, name: true } },
      createdBy: { select: { id: true, email: true, name: true } },
    },
  });
  res.json({ tasks });
});

tasksRouter.post("/", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  if (!projectId) return;
  let access;
  try {
    access = await requireProjectMember(req.userId!, projectId);
  } catch (e) {
    const err = e as { status?: number };
    res.status(err.status ?? 500).json({ error: "Forbidden" });
    return;
  }
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const { title, description, status, assigneeId, dueDate } = parsed.data;
  if (access.role === "MEMBER" && assigneeId && assigneeId !== req.userId) {
    res.status(403).json({ error: "Members can only assign tasks to themselves" });
    return;
  }
  try {
    await assertAssigneeInProject(projectId, assigneeId ?? null);
  } catch (e) {
    const err = e as { message?: string; status?: number };
    res.status(err.status ?? 400).json({ error: "Assignee must be a project member" });
    return;
  }
  const task = await prisma.task.create({
    data: {
      projectId,
      title,
      description: description ?? null,
      status: status ?? "TODO",
      assigneeId: assigneeId ?? null,
      createdById: req.userId!,
      dueDate: dueDate ? new Date(dueDate) : null,
    },
    include: {
      assignee: { select: { id: true, email: true, name: true } },
      createdBy: { select: { id: true, email: true, name: true } },
    },
  });
  res.status(201).json({ task });
});

tasksRouter.patch("/:taskId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  const taskId = taskIdOr400(req, res);
  if (!projectId || !taskId) return;
  const access = await getProjectAccess(req.userId!, projectId);
  if (!access) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const existing = await prisma.task.findFirst({
    where: { id: taskId, projectId },
  });
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  if (access.role === "MEMBER") {
    const isAssignee = existing.assigneeId === req.userId;
    const isCreator = existing.createdById === req.userId;
    if (!isAssignee && !isCreator) {
      res.status(403).json({ error: "You can only edit tasks you created or are assigned to" });
      return;
    }
    if (parsed.data.assigneeId !== undefined && parsed.data.assigneeId !== existing.assigneeId) {
      if (!isCreator || parsed.data.assigneeId !== req.userId) {
        res.status(403).json({ error: "Members cannot reassign tasks to others" });
        return;
      }
    }
  }
  const { assigneeId, dueDate, ...rest } = parsed.data;
  try {
    if (assigneeId !== undefined) {
      await assertAssigneeInProject(projectId, assigneeId);
    }
  } catch (e) {
    const err = e as { status?: number };
    res.status(err.status ?? 400).json({ error: "Assignee must be a project member" });
    return;
  }
  const data: Record<string, unknown> = { ...rest };
  if (assigneeId !== undefined) data.assigneeId = assigneeId;
  if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;
  if (Object.keys(data).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  const task = await prisma.task.update({
    where: { id: taskId },
    data,
    include: {
      assignee: { select: { id: true, email: true, name: true } },
      createdBy: { select: { id: true, email: true, name: true } },
    },
  });
  res.json({ task });
});

tasksRouter.delete("/:taskId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  const taskId = taskIdOr400(req, res);
  if (!projectId || !taskId) return;
  const access = await getProjectAccess(req.userId!, projectId);
  if (!access) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const existing = await prisma.task.findFirst({
    where: { id: taskId, projectId },
  });
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  if (access.role === "ADMIN") {
    await prisma.task.delete({ where: { id: taskId } });
    res.status(204).send();
    return;
  }
  if (existing.createdById === req.userId) {
    await prisma.task.delete({ where: { id: taskId } });
    res.status(204).send();
    return;
  }
  res.status(403).json({ error: "Only admins or the task creator can delete this task" });
});
