import type { ProjectRole } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export type ProjectAccess = {
  projectId: string;
  role: ProjectRole;
  userId: string;
};

export async function getProjectAccess(
  userId: string,
  projectId: string
): Promise<ProjectAccess | null> {
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { projectId: true, role: true, userId: true },
  });
  return member;
}

export async function requireProjectMember(userId: string, projectId: string) {
  const access = await getProjectAccess(userId, projectId);
  if (!access) {
    const err = new Error("FORBIDDEN") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return access;
}

export async function requireProjectAdmin(userId: string, projectId: string) {
  const access = await requireProjectMember(userId, projectId);
  if (access.role !== "ADMIN") {
    const err = new Error("FORBIDDEN_ADMIN") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return access;
}
