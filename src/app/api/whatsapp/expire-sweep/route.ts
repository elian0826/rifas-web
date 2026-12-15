import { NextResponse } from "next/server";
import { notifyExpiredReservations } from "@/infrastructure/whatsapp/notifications";

async function handle(request: Request) {
  const secret = process.env.WHATSAPP_AUTOMATION_SECRET;
  if (secret) {
    const header = request.headers.get("authorization") ?? "";
    const provided = header.startsWith("Bearer ") ? header.slice(7) : request.headers.get("x-automation-secret");
    if (provided !== secret) {
      return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
    }
  }

  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? "50");
  const result = await notifyExpiredReservations({ limit: Number.isFinite(limit) ? limit : 50 });
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}

export async function POST(request: Request) {
  try { return await handle(request); } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try { return await handle(request); } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
