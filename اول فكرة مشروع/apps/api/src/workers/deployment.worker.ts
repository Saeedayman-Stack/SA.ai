import { prisma } from "../db/prisma";

export async function cleanupOldDeployments(days = 7) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  await prisma.deployment.deleteMany({
    where: {
      created_at: {
        lt: cutoff
      },
      status: "failed"
    }
  });
}

