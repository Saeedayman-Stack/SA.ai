import type { FastifyInstance } from "fastify";
import Stripe from "stripe";
import { z } from "zod";
import { prisma } from "../db/prisma";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", {
  apiVersion: "2024-06-20"
});

const checkoutSchema = z.object({
  plan: z.enum(["free", "pro", "team"]),
  successUrl: z.string().url(),
  cancelUrl: z.string().url()
});

export function registerBillingRoutes(app: FastifyInstance) {
  app.post("/billing/checkout", async (request, reply) => {
    const userEmail = request.headers["x-user-email"];
    if (!userEmail || typeof userEmail !== "string") {
      reply.code(401);
      return { error: "Unauthorized" };
    }

    const parsed = checkoutSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: "Invalid checkout payload" };
    }

    const { plan, successUrl, cancelUrl } = parsed.data;

    const user =
      (await prisma.user.findUnique({ where: { email: userEmail } })) ??
      (await prisma.user.create({
        data: { email: userEmail, plan: "free" }
      }));

    const priceId =
      plan === "pro"
        ? process.env.STRIPE_PRICE_PRO
        : process.env.STRIPE_PRICE_TEAM;

    if (!priceId) {
      reply.code(500);
      return { error: "Stripe price not configured" };
    }

    const customer =
      user.stripe_customer_id &&
      (await stripe.customers.retrieve(user.stripe_customer_id).catch(() => null));

    const customerId =
      customer && !("deleted" in customer)
        ? customer.id
        : (
            await stripe.customers.create({
              email: user.email
            })
          ).id;

    if (!user.stripe_customer_id) {
      await prisma.user.update({
        where: { id: user.id },
        data: { stripe_customer_id: customerId }
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [
        {
          price: priceId,
          quantity: 1
        }
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId: user.id,
        plan
      }
    });

    return { url: session.url };
  });

  app.post("/billing/webhook", async (request, reply) => {
    const sig = request.headers["stripe-signature"];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
      reply.code(400);
      return { error: "Missing signature" };
    }

    let event: Stripe.Event;

    try {
      const rawBody = (request.raw as any).rawBody ?? JSON.stringify(request.body);
      event = stripe.webhooks.constructEvent(
        rawBody,
        sig as string,
        webhookSecret
      );
    } catch (err) {
      reply.code(400);
      return { error: `Webhook Error: ${(err as Error).message}` };
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const plan = session.metadata?.plan as "pro" | "team" | undefined;
      const userId = session.metadata?.userId;
      if (plan && userId) {
        await prisma.user.update({
          where: { id: userId },
          data: { plan }
        });
      }
    }

    reply.code(200);
    return { received: true };
  });
}

