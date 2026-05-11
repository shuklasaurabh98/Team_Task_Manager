import { Router, type Response } from "express";
import { prisma } from "../lib/prisma.js";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { requireProjectAdmin, requireProjectMember } from "../services/projectAccess.js";
import { asStringParam } from "../util/routeParams.js";
import {
  createProjectSchema,
  updateProjectSchema,
  addMemberSchema,
  updateMemberRoleSchema,
} from "../validators/schemas.js";

function projectIdOr400(req: AuthedRequest, res: Response): string | undefined {
  const id = asStringParam(req.params.projectId);
  if (!id) {
    res.status(400).json({ error: "Invalid project id" });
    return undefined;
  }
  return id;
}

function memberIdOr400(req: AuthedRequest, res: Response): string | undefined {
  const id = asStringParam(req.params.memberId);
  if (!id) {
    res.status(400).json({ error: "Invalid member id" });
    return undefined;
  }
  return id;
}

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

projectsRouter.get("/", async (req: AuthedRequest, res) => {
  const memberships = await prisma.projectMember.findMany({
    where: { userId: req.userId! },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          description: true,
          ownerId: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { tasks: true, members: true } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });
  res.json({
    projects: memberships.map((m) => {
      const { _count, ...project } = m.project;
      return {
        ...project,
        myRole: m.role,
        taskCount: _count.tasks,
        memberCount: _count.members,
      };
    }),
  });
});

projectsRouter.post("/", async (req: AuthedRequest, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const { name, description } = parsed.data;
  const project = await prisma.$transaction(async (tx) => {
    const p = await tx.project.create({
      data: {
        name,
        description: description ?? null,
        ownerId: req.userId!,
      },
    });
    await tx.projectMember.create({
      data: { projectId: p.id, userId: req.userId!, role: "ADMIN" },
    });
    return p;
  });
  res.status(201).json({ project });
});

projectsRouter.get("/:projectId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  if (!projectId) return;
  try {
    await requireProjectMember(req.userId!, projectId);
  } catch (e) {
    const err = e as { status?: number };
    res.status(err.status ?? 500).json({ error: "Not a member of this project" });
    return;
  }
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        include: { user: { select: { id: true, email: true, name: true } } },
      },
      _count: { select: { tasks: true } },
    },
  });
  const me = project?.members.find((m) => m.userId === req.userId);
  res.json({
    project: project
      ? {
          id: project.id,
          name: project.name,
          description: project.description,
          ownerId: project.ownerId,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
          myRole: me?.role,
          taskCount: project._count.tasks,
          members: project.members.map((m) => ({
            id: m.id,
            userId: m.userId,
            role: m.role,
            joinedAt: m.joinedAt,
            user: m.user,
          })),
        }
      : null,
  });
});

projectsRouter.patch("/:projectId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  if (!projectId) return;
  try {
    await requireProjectAdmin(req.userId!, projectId);
  } catch (e) {
    const err = e as { message?: string; status?: number };
    const status = err.status ?? 500;
    res
      .status(status)
      .json({ error: err.message === "FORBIDDEN_ADMIN" ? "Admin role required" : "Forbidden" });
    return;
  }
  const parsed = updateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  if (Object.keys(data).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  const project = await prisma.project.update({
    where: { id: projectId },
    data,
  });
  res.json({ project });
});

projectsRouter.delete("/:projectId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  if (!projectId) return;
  try {
    await requireProjectAdmin(req.userId!, projectId);
  } catch (e) {
    const err = e as { message?: string; status?: number };
    const status = err.status ?? 500;
    res
      .status(status)
      .json({ error: err.message === "FORBIDDEN_ADMIN" ? "Admin role required" : "Forbidden" });
    return;
  }
  await prisma.project.delete({ where: { id: projectId } });
  res.status(204).send();
});

/** Add member by email — ADMIN only */
projectsRouter.post("/:projectId/members", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  if (!projectId) return;
  try {
    await requireProjectAdmin(req.userId!, projectId);
  } catch (e) {
    const err = e as { message?: string; status?: number };
    res.status(err.status ?? 500).json({ error: "Admin role required" });
    return;
  }
  const parsed = addMemberSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const { email, role } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) {
    res.status(404).json({ error: "No user with that email" });
    return;
  }
  try {
    const member = await prisma.projectMember.create({
      data: {
        projectId,
        userId: user.id,
        role,
      },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
    res.status(201).json({ member });
  } catch {
    res.status(409).json({ error: "User is already a member" });
  }
});

projectsRouter.patch("/:projectId/members/:memberId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  const memberId = memberIdOr400(req, res);
  if (!projectId || !memberId) return;
  try {
    await requireProjectAdmin(req.userId!, projectId);
  } catch (e) {
    const err = e as { status?: number };
    res.status(err.status ?? 500).json({ error: "Admin role required" });
    return;
  }
  const parsed = updateMemberRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const target = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  });
  if (!target) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  if (parsed.data.role === "MEMBER" && target.role === "ADMIN") {
    const adminCount = await prisma.projectMember.count({
      where: { projectId, role: "ADMIN" },
    });
    if (adminCount <= 1) {
      res.status(400).json({ error: "Cannot demote the only admin" });
      return;
    }
  }
  const member = await prisma.projectMember.update({
    where: { id: memberId },
    data: { role: parsed.data.role },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  res.json({ member });
});

projectsRouter.delete("/:projectId/members/:memberId", async (req: AuthedRequest, res) => {
  const projectId = projectIdOr400(req, res);
  const memberId = memberIdOr400(req, res);
  if (!projectId || !memberId) return;
  try {
    await requireProjectAdmin(req.userId!, projectId);
  } catch (e) {
    const err = e as { status?: number };
    res.status(err.status ?? 500).json({ error: "Admin role required" });
    return;
  }
  const target = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  });
  if (!target) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (target.userId === project?.ownerId) {
    res.status(400).json({ error: "Cannot remove the project owner from the team" });
    return;
  }
  if (target.role === "ADMIN") {
    const adminCount = await prisma.projectMember.count({
      where: { projectId, role: "ADMIN" },
    });
    if (adminCount <= 1) {
      res.status(400).json({ error: "Cannot remove the only admin" });
      return;
    }
  }
  await prisma.projectMember.delete({ where: { id: memberId } });
  res.status(204).send();
});
