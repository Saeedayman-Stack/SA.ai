import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma";

const projectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  is_public: z.boolean().optional()
});

export function registerProjectRoutes(app: FastifyInstance) {
  app.get("/projects", async (request) => {
    const userEmail = request.headers["x-user-email"];
    if (!userEmail || typeof userEmail !== "string") {
      return [];
    }

    const user = await prisma.user.findUnique({
      where: { email: userEmail },
      include: { projects: true }
    });

    return user?.projects ?? [];
  });

  app.post("/projects", async (request, reply) => {
    const userEmail = request.headers["x-user-email"];
    if (!userEmail || typeof userEmail !== "string") {
      reply.code(401);
      return { error: "Unauthorized" };
    }

    const parsed = projectSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: "Invalid project payload" };
    }

    const user =
      (await prisma.user.findUnique({ where: { email: userEmail } })) ??
      (await prisma.user.create({
        data: { email: userEmail, plan: "free" }
      }));

    const project = await prisma.project.create({
      data: {
        user_id: user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        is_public: parsed.data.is_public ?? false
      }
    });

    return project;
  });

  app.get("/projects/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        files: true,
        messages: {
          orderBy: { created_at: "asc" }
        }
      }
    });

    if (!project) {
      reply.code(404);
      return { error: "Not found" };
    }

    return project;
  });
}

