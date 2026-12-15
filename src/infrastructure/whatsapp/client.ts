import { normalizeWhatsappNumber } from "@/features/whatsapp/services/messages";

export type WhatsAppSendResult =
  | { ok: true; status: "sent" | "skipped"; provider: string; to: string; detail?: string }
  | { ok: false; status: "error"; provider: string; to: string; detail: string };

type SendInput = { to: string; message: string; dedupeKey?: string };

function getProvider() {
  return (process.env.WHATSAPP_PROVIDER ?? "auto").toLowerCase();
}

export function whatsappIsConfigured(): boolean {
  const provider = getProvider();
  if (provider === "webhook") return Boolean(process.env.WHATSAPP_WEBHOOK_URL);
  if (provider === "meta") return Boolean(process.env.WHATSAPP_META_TOKEN && process.env.WHATSAPP_META_PHONE_NUMBER_ID);
  // auto: either one
  return Boolean(process.env.WHATSAPP_WEBHOOK_URL || (process.env.WHATSAPP_META_TOKEN && process.env.WHATSAPP_META_PHONE_NUMBER_ID));
}

export async function sendWhatsAppMessage(input: SendInput): Promise<WhatsAppSendResult> {
  const to = normalizeWhatsappNumber(input.to);
  if (!/^57\d{10}$/.test(to)) {
    return { ok: false, status: "error", provider: "none", to, detail: "Teléfono inválido (se espera 57 + 10 dígitos)." };
  }

  const provider = getProvider();
  const hasWebhook = Boolean(process.env.WHATSAPP_WEBHOOK_URL);
  const hasMeta = Boolean(process.env.WHATSAPP_META_TOKEN && process.env.WHATSAPP_META_PHONE_NUMBER_ID);

  const useWebhook = provider === "webhook" || (provider === "auto" && hasWebhook);
  const useMeta = provider === "meta" || (provider === "auto" && !hasWebhook && hasMeta);

  if (useWebhook) return sendViaWebhook(to, input.message, input.dedupeKey);
  if (useMeta) return sendViaMeta(to, input.message);

  return { ok: true, status: "skipped", provider: "none", to, detail: "WhatsApp no configurado (faltan variables de entorno)." };
}

async function sendViaWebhook(to: string, message: string, dedupeKey?: string): Promise<WhatsAppSendResult> {
  const url = process.env.WHATSAPP_WEBHOOK_URL;
  if (!url) return { ok: true, status: "skipped", provider: "webhook", to, detail: "WHATSAPP_WEBHOOK_URL no configurada." };
  const secret = process.env.WHATSAPP_WEBHOOK_SECRET || process.env.WHATSAPP_WEBHOOK_BEARER;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      ...(process.env.WHATSAPP_WEBHOOK_SECRET ? { "x-webhook-secret": process.env.WHATSAPP_WEBHOOK_SECRET } : {}),
    },
    body: JSON.stringify({ to, message, dedupeKey, channel: "whatsapp" }),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { ok: false, status: "error", provider: "webhook", to, detail: `Webhook HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}` };
  }
  return { ok: true, status: "sent", provider: "webhook", to };
}

async function sendViaMeta(to: string, message: string): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_META_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_META_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) return { ok: true, status: "skipped", provider: "meta", to, detail: "Faltan WHATSAPP_META_TOKEN/WHATSAPP_META_PHONE_NUMBER_ID." };

  const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: message, preview_url: false },
    }),
    cache: "no-store",
  });

  const payload = await res.json().catch(() => null) as { error?: { message?: string } } | null;
  if (!res.ok) {
    return { ok: false, status: "error", provider: "meta", to, detail: payload?.error?.message || `Meta HTTP ${res.status}` };
  }
  return { ok: true, status: "sent", provider: "meta", to };
}
