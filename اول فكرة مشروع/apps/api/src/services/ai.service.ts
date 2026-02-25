import { Anthropic } from "@anthropic-ai/sdk";
import { Readable } from "node:stream";
import { prisma } from "../db/prisma";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY ?? ""
});

const SYSTEM_PROMPT = `
You are an expert full-stack developer. When given a user request, generate 
complete, production-ready code. Always:
- Generate ALL files needed (index.html, CSS, JS, or full React/Next.js app)
- Use modern best practices and clean architecture
- Include proper error handling
- Make the UI beautiful with Tailwind CSS
- Return structured JSON: { "files": [{ "path": string, "content": string }], "explanation": string, "commands": string[] }
`;

interface GenerateOptions {
  projectId: string;
  messages: { role: "user" | "assistant" | "system"; content: string }[];
  onChunk: (data: unknown) => void;
}

export async function generateAppCodeStream({
  projectId,
  messages,
  onChunk
}: GenerateOptions): Promise<Readable> {
  const readable = new Readable({
    read() {
      // no-op, we will push from stream events
    }
  });

  const history = messages.map((m) => ({
    role: m.role,
    content: m.content
  }));

  const stream = await anthropic.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 8000,
    temperature: 0.3,
    system: SYSTEM_PROMPT,
    messages: history
  });

  let fullText = "";

  stream.on("text", (text) => {
    fullText += text;
    const payload = { type: "delta", text };
    onChunk(payload);
    readable.push(JSON.stringify(payload));
  });

  stream.on("message", async (msg) => {
    try {
      const jsonStart = msg.content.find(
        (c) => c.type === "text"
      ) as { type: "text"; text: string } | undefined;

      if (!jsonStart) return;

      const parsed = JSON.parse(jsonStart.text) as {
        files: { path: string; content: string }[];
        explanation: string;
        commands: string[];
      };

      await prisma.$transaction(async (tx) => {
        for (const file of parsed.files) {
          await tx.file.upsert({
            where: {
              project_id_path: {
                project_id: projectId,
                path: file.path
              }
            },
            update: {
              content: file.content
            },
            create: {
              project_id: projectId,
              path: file.path,
              content: file.content
            }
          });
        }

        await tx.message.create({
          data: {
            project_id: projectId,
            role: "assistant",
            content: parsed.explanation
          }
        });
      });

      const payload = { type: "complete", text: fullText };
      onChunk(payload);
      readable.push(JSON.stringify(payload));
      readable.push(null);
    } catch (err) {
      const payload = { type: "error", message: "Failed to parse generation" };
      onChunk(payload);
      readable.push(JSON.stringify(payload));
      readable.push(null);
    }
  });

  stream.on("error", (err) => {
    const payload = { type: "error", message: (err as Error).message };
    onChunk(payload);
    readable.push(JSON.stringify(payload));
    readable.push(null);
  });

  stream.on("end", () => {
    readable.push(null);
  });

  return readable;
}

