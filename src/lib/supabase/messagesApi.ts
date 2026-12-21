import { parseSellerMessage, UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { getAccessToken } from "@/lib/supabase/authSession";
import { requireSupabase } from "@/lib/supabase/client";
import type {
  EmailDeliveryResult,
  EmailDeliveryStatus,
  SellerInboxMessage,
  SendMessageResult,
} from "@/types/marketplace";

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const VALID_EMAIL_STATUS = new Set<EmailDeliveryStatus>([
  "sent",
  "sandbox_restricted",
  "failed",
  "skipped",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseEmailResult(raw: unknown): EmailDeliveryResult {
  if (!isRecord(raw)) {
    return {
      status: "failed",
      note: "Message saved in Supabase, but email status was unavailable.",
    };
  }
  const status =
    typeof raw.status === "string" &&
    VALID_EMAIL_STATUS.has(raw.status as EmailDeliveryStatus)
      ? (raw.status as EmailDeliveryStatus)
      : "failed";
  const note =
    typeof raw.note === "string" && raw.note.trim().length > 0
      ? raw.note.trim()
      : "Message saved in Supabase.";
  const id =
    typeof raw.id === "string" && raw.id.trim().length > 0
      ? raw.id.trim()
      : undefined;
  return id ? { status, id, note } : { status, note };
}

export async function sendSellerMessage(input: {
  listingId: string;
  buyerName: string;
  buyerEmail: string;
  message: string;
}): Promise<SendMessageResult> {
  const listingId = input.listingId.trim();
  const buyerName = input.buyerName.trim() || "Campus Buyer";
  const buyerEmail = input.buyerEmail.trim();
  const message = input.message.trim();

  if (!UUID_PATTERN.test(listingId)) {
    throw new Error("Invalid listing identifier.");
  }
  if (buyerName.length > 80) {
    throw new Error("Your name must be 80 characters or fewer.");
  }
  if (buyerEmail.length > 254 || !EMAIL_PATTERN.test(buyerEmail)) {
    throw new Error("Enter a valid email address.");
  }
  if (message.length < 1 || message.length > 1000) {
    throw new Error("Message must be between 1 and 1000 characters.");
  }

  const accessToken = await getAccessToken();
  const response = await fetch("/api/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ listingId, buyerName, buyerEmail, message }),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const serverError =
      isRecord(payload) && typeof payload.error === "string" && payload.error.trim()
        ? payload.error.trim()
        : "Could not send your message right now.";
    throw new Error(serverError);
  }

  if (!isRecord(payload)) {
    throw new Error("Server returned an unexpected inquiry response.");
  }

  const parsedMessage = parseSellerMessage(payload.message);
  if (parsedMessage === null) {
    throw new Error("Server returned an unexpected message payload.");
  }

  return {
    ok: true,
    saved: true,
    message: parsedMessage,
    email: parseEmailResult(payload.email),
  };
}

export async function fetchSellerInbox(
  userId: string,
): Promise<SellerInboxMessage[]> {
  const trimmedUserId = userId.trim();
  if (!UUID_PATTERN.test(trimmedUserId)) return [];

  const { supabase } = requireSupabase();
  const { data, error } = await supabase
    .from("messages")
    .select(
      "id, listing_id, listing_owner_id, buyer_user_id, buyer_name, buyer_email, seller_email, message, created_at, listings(title)",
    )
    .eq("listing_owner_id", trimmedUserId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(error.message || "Could not load buyer inquiries.");
  }
  if (!Array.isArray(data)) return [];

  const inbox: SellerInboxMessage[] = [];
  for (const row of data) {
    const parsed = parseSellerMessage(row);
    if (parsed !== null) inbox.push(parsed);
  }
  return inbox;
}
