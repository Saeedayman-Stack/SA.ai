import type { Server as SocketIOServer } from "socket.io";
import type { Deployment, File, Project } from "@prisma/client";
import { prisma } from "../db/prisma";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs/promises";

const execAsync = promisify(exec);

type ProjectWithFiles = Project & { files: File[] };

export async function triggerDeployment(
  io: SocketIOServer,
  project: ProjectWithFiles,
  deploymentId: string
) {
  const workDir = path.join(
    process.cwd(),
    ".deployments",
    project.id,
    deploymentId
  );

  await fs.mkdir(workDir, { recursive: true });

  for (const file of project.files) {
    const filePath = path.join(workDir, file.path);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, file.content, "utf8");
  }

  const dockerfilePath = path.join(workDir, "Dockerfile");
  const hasDockerfile = await fileExists(dockerfilePath);

  if (!hasDockerfile) {
    const dockerfile = `
FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm install --production || pnpm install --prod || yarn install --production
CMD ["npm", "start"]
`;
    await fs.writeFile(dockerfilePath, dockerfile, "utf8");
  }

  const imageTag = `yourplatformname-${project.id}-${deploymentId}`.toLowerCase();

  try {
    io.emit("deployment:update", {
      deploymentId,
      status: "building"
    });

    await execAsync(`docker build -t ${imageTag} .`, { cwd: workDir });

    io.emit("deployment:update", {
      deploymentId,
      status: "running"
    });

    const subdomain = `${project.name
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")}-${deploymentId.slice(0, 6)}`;
    const url = `https://${subdomain}.yourplatform.com`;

    await prisma.deployment.update({
      where: { id: deploymentId },
      data: { status: "success", url }
    });

    await prisma.project.update({
      where: { id: project.id },
      data: { deployed_url: url }
    });

    io.emit("deployment:update", {
      deploymentId,
      status: "success",
      url
    });
  } catch (err) {
    await prisma.deployment.update({
      where: { id: deploymentId },
      data: { status: "failed" }
    });

    io.emit("deployment:update", {
      deploymentId,
      status: "failed"
    });
  }
}

async function fileExists(p: string) {
  try {
    await fs.stat(p);
    return true;
  } catch {
    return false;
  }
}

