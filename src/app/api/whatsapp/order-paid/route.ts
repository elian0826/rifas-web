import { NextResponse } from "next/server";
import { notifyOrderPaid } from "@/infrastructure/whatsapp/notifications";

export async function POST(request: Request) {
  try {
    // Idempotent endpoint: only sends when the order is actually paid and not notified yet.
    // Optional secret check (useful when calling from external automations).
    const secret = process.env.WHATSAPP_AUTOMATION_SECRET;
    const header = request.headers.get("authorization") ?? "";
    const provided = header.startsWith("Bearer ") ? header.slice(7) : request.headers.get("x-automation-secret");
    if (secret && provided && provided !== secret) {
      return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({})) as { orderId?: string };
    const orderId = String(body.orderId ?? "").trim();
    if (!orderId) return NextResponse.json({ ok: false, error: "orderId es requerido." }, { status: 400 });

    const result = await notifyOrderPaid(orderId);
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
