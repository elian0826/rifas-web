import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    // Punto de integración futuro (proveedor externo de WhatsApp/API).
    // Por ahora solo recibe la notificación para no afectar el flujo de reserva/pago.
    await request.json().catch(() => null);
    return NextResponse.json({ ok: true, pendingIntegration: true });
  } catch {
    // No debe romper la experiencia del cliente.
    return NextResponse.json({ ok: true, pendingIntegration: true });
  }
}
