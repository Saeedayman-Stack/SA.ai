import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { generateAppCodeStream } from "../services/ai.service";

const generateBodySchema = z.object({
  projectId: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant", "system"]),
      content: z.string()
    })
  )
});

export function registerAiRoutes(app: FastifyInstance) {
  app.post("/ai/generate", async (request, reply) => {
    const parseResult = generateBodySchema.safeParse(request.body);
    if (!parseResult.success) {
      reply.code(400);
      return { error: "Invalid request body" };
    }

    const { projectId, messages } = parseResult.data;

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });

    const stream = await generateAppCodeStream({
      projectId,
      messages,
      onChunk: (chunk) => {
        reply.raw.write(`data: ${JSON.stringify(chunk)}\n\n`);
      }
    });

    stream.on("end", () => {
      reply.raw.write("event: end\ndata: {}\n\n");
      reply.raw.end();
    });

    stream.on("error", (err) => {
      app.log.error(err);
      reply.raw.write(
        `event: error\ndata: ${JSON.stringify({ message: "Generation failed" })}\n\n`
      );
      reply.raw.end();
    });

    request.raw.on("close", () => {
      stream.destroy();
    });

    return reply;
  });
}

