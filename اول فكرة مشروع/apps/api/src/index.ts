import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { Server as SocketIOServer } from "socket.io";
import { createServer } from "http";
import { registerAiRoutes } from "./routes/ai";
import { registerProjectRoutes } from "./routes/projects";
import { registerDeployRoutes } from "./routes/deploy";
import { registerBillingRoutes } from "./routes/billing";

const fastify = Fastify({
  logger: true
});

const httpServer = createServer(fastify.server);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.WEB_ORIGIN ?? "*",
    methods: ["GET", "POST"]
  }
});

declare module "fastify" {
  interface FastifyInstance {
    io: SocketIOServer;
  }
}

fastify.decorate("io", io);

fastify.register(cors, {
  origin: process.env.WEB_ORIGIN ?? true,
  credentials: true
});

fastify.register(rateLimit, {
  max: 60,
  timeWindow: "1 minute"
});

fastify.get("/health", async () => {
  return { status: "ok", service: "yourplatformname-api" };
});

registerAiRoutes(fastify);
registerProjectRoutes(fastify);
registerDeployRoutes(fastify);
registerBillingRoutes(fastify);

io.on("connection", (socket) => {
  fastify.log.info({ id: socket.id }, "socket connected");
  socket.on("disconnect", () => {
    fastify.log.info({ id: socket.id }, "socket disconnected");
  });
});

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 4000;
    await fastify.listen({ port, host: "0.0.0.0" });
    httpServer.listen(port);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

void start();

