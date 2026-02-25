import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { triggerDeployment } from "../services/deploy.service";

const deploySchema = z.object({
  projectId: z.string()
});

export function registerDeployRoutes(app: FastifyInstance) {
  app.post("/deploy", async (request, reply) => {
    const parsed = deploySchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: "Invalid deploy payload" };
    }

    const project = await prisma.project.findUnique({
      where: { id: parsed.data.projectId },
      include: { files: true }
    });

    if (!project) {
      reply.code(404);
      return { error: "Project not found" };
    }

    const deployment = await prisma.deployment.create({
      data: {
        project_id: project.id,
        status: "pending"
      }
    });

    void triggerDeployment(app.io, project, deployment.id);

    return { deploymentId: deployment.id, status: deployment.status };
  });

  app.get("/deploy/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const deployment = await prisma.deployment.findUnique({ where: { id } });
    if (!deployment) {
      reply.code(404);
      return { error: "Not found" };
    }
    return deployment;
  });
}

