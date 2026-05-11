import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/", async (req: AuthedRequest, res) => {
  const now = new Date();
  const memberships = await prisma.projectMember.findMany({
    where: { userId: req.userId! },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          tasks: { select: { id: true, status: true, dueDate: true } },
        },
      },
    },
  });

  const projects = memberships.map((m) => {
    const tasks = m.project.tasks;
    const counts = { TODO: 0, IN_PROGRESS: 0, DONE: 0, overdue: 0 };
    for (const t of tasks) {
      counts[t.status]++;
      if (t.dueDate && t.dueDate < now && t.status !== "DONE") counts.overdue++;
    }
    return {
      id: m.project.id,
      name: m.project.name,
      myRole: m.role,
      taskCounts: counts,
      overdueTaskCount: counts.overdue,
    };
  });

  const myOpenTasks = await prisma.task.findMany({
    where: {
      assigneeId: req.userId!,
      status: { not: "DONE" },
      project: { members: { some: { userId: req.userId! } } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    take: 50,
    include: {
      project: { select: { id: true, name: true } },
      assignee: { select: { id: true, name: true } },
    },
  });

  const overdueTasks = await prisma.task.findMany({
    where: {
      dueDate: { lt: now },
      status: { not: "DONE" },
      project: { members: { some: { userId: req.userId! } } },
    },
    orderBy: { dueDate: "asc" },
    take: 50,
    include: {
      project: { select: { id: true, name: true } },
      assignee: { select: { id: true, email: true, name: true } },
    },
  });

  res.json({
    projects,
    myOpenTasks,
    overdueTasks,
  });
});
