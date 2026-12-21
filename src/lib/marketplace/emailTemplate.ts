import { formatPrice } from "@/lib/marketplace/formatters";

const HTML_ESCAPE_MAP: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}

export interface InquiryEmailPayload {
  listingTitle: string;
  listingPrice: number;
  listingUrl: string;
  sellerName: string;
  buyerName: string;
  buyerEmail: string;
  message: string;
}

export interface BuiltInquiryEmail {
  subject: string;
  html: string;
  text: string;
}

function sanitizeHeaderText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function buildInquiryEmail(
  payload: InquiryEmailPayload,
): BuiltInquiryEmail {
  const safeTitleText = sanitizeHeaderText(payload.listingTitle);
  const priceLabel = formatPrice(payload.listingPrice);
  const subject = `New inquiry about ${safeTitleText} (${priceLabel})`;

  const safeSeller = escapeHtml(payload.sellerName);
  const safeBuyer = escapeHtml(payload.buyerName);
  const safeBuyerEmail = escapeHtml(payload.buyerEmail);
  const safeTitle = escapeHtml(payload.listingTitle);
  const safePrice = escapeHtml(priceLabel);
  const safeUrl = escapeHtml(payload.listingUrl);
  const safeMessageHtml = escapeHtml(payload.message).replace(/\r?\n/g, "<br />");

  const html = [
    '<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1c1917;background:#faf9f6;">',
    '<p style="margin:0 0 12px;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#78716c;">Campus Marketplace</p>',
    `<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#1c1917;">New message for ${safeTitle}</h1>`,
    `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#44403c;">Hi ${safeSeller}, <strong>${safeBuyer}</strong> (${safeBuyerEmail}) sent an inquiry about your listing priced at <strong>${safePrice}</strong>.</p>`,
    `<div style="margin:0 0 20px;padding:16px;border:1px solid #e7e5e4;border-radius:10px;background:#ffffff;font-size:14px;line-height:1.6;color:#1c1917;">${safeMessageHtml}</div>`,
    `<p style="margin:0 0 20px;"><a href="${safeUrl}" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#1c1917;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">View listing</a></p>`,
    '<p style="margin:0;font-size:12px;line-height:1.5;color:#78716c;">Reply directly to this email to reach the buyer.</p>',
    "</div>",
  ].join("");

  const text = [
    "Campus Marketplace",
    "",
    `Hi ${payload.sellerName},`,
    "",
    `${payload.buyerName} (${payload.buyerEmail}) sent a message about "${payload.listingTitle}" (${priceLabel}):`,
    "",
    payload.message,
    "",
    `View listing: ${payload.listingUrl}`,
    "Reply directly to this email to respond to the buyer.",
  ].join("\n");

  return { subject, html, text };
}
