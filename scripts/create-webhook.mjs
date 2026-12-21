#!/usr/bin/env node
import Stripe from "stripe";

const REQUIRED_EVENTS = ["checkout.session.completed", "account.updated"];

function validateWebhookUrl(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    throw new Error("WEBHOOK_URL environment variable is required (e.g. https://your-app.vercel.app/api/stripe/webhook).");
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("WEBHOOK_URL is not a valid URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("WEBHOOK_URL must use https://.");
  }
  return parsed.toString();
}

async function main() {
  const secretKey = (process.env.STRIPE_SECRET_KEY ?? "").trim();
  if (!secretKey || (!secretKey.startsWith("sk_") && !secretKey.startsWith("rk_"))) {
    throw new Error("STRIPE_SECRET_KEY environment variable is required.");
  }
  const webhookUrl = validateWebhookUrl(process.env.WEBHOOK_URL);

  const stripe = new Stripe(secretKey);
  const existing = await stripe.webhookEndpoints.list({ limit: 100 });
  const match = existing.data.find(
    (endpoint) =>
      endpoint.url === webhookUrl &&
      endpoint.status === "enabled" &&
      REQUIRED_EVENTS.every(
        (evt) => endpoint.enabled_events.includes("*") || endpoint.enabled_events.includes(evt),
      ),
  );

  if (match) {
    console.log("Webhook endpoint already exists (no duplicate created):");
    console.log(`  id: ${match.id}`);
    console.log(`  url: ${match.url}`);
    console.log(`  events: ${match.enabled_events.join(", ")}`);
    console.log("Note: Stripe only returns the signing secret when the endpoint is first created.");
    return;
  }

  const created = await stripe.webhookEndpoints.create({
    url: webhookUrl,
    connect: true,
    enabled_events: REQUIRED_EVENTS,
    description: "Campus Marketplace Stripe Connect webhook",
  });

  console.log("Created Stripe Connect webhook endpoint:");
  console.log(`  id: ${created.id}`);
  console.log(`  url: ${created.url}`);
  console.log(`  events: ${created.enabled_events.join(", ")}`);
  if (created.secret) {
    console.log("");
    console.log("Signing secret (shown once — save as STRIPE_WEBHOOK_SECRET):");
    console.log(created.secret);
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "Failed to create Stripe webhook endpoint.";
  console.error(`Error: ${message}`);
  process.exit(1);
});
