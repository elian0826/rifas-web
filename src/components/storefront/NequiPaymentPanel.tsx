import { Check, CheckCircle2, Clipboard, Clock3, ExternalLink, MessageCircle, Smartphone, XCircle } from "lucide-react";
import { useState } from "react";
import type { Raffle } from "@/domain/entities/raffle";
import { useReservationCountdown } from "@/features/pagos/hooks/useReservationCountdown";
import { formatCop, formatScheduleLabel } from "@/lib/formatters";
import { BRAND_NAME } from "@/lib/brand";

export default function NequiPaymentPanel({ raffle, numbers, total, expiresAt, whatsappUrl, buyerName, orderId, reported, onChooseAgain, onReported }: {
  raffle: Raffle;
  numbers: number[];
  total: number;
  expiresAt: string | null;
  whatsappUrl: string;
  buyerName: string;
  orderId: string;
  reported: boolean;
  onChooseAgain: () => void;
  onReported: () => void;
}) {
  const [copied, setCopied] = useState<"phone" | "amount" | "">("");
  const countdown = useReservationCountdown(expiresAt);
  async function copy(value: string, field: "phone" | "amount") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      window.setTimeout(() => setCopied(""), 2200);
    } catch {
      setCopied("");
    }
  }
  function openNequi() {
    void copy(raffle.nequi_numero.replace(/\D/g, ""), "phone");
    window.location.href = `nequi://`;
  }
  function reportPayment() {
    if (whatsappUrl) window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    onReported();
  }
  return <section className="purchase-panel nequi-panel" id="nequi-payment-panel" aria-labelledby="nequi-title">
    <div className="purchase-panel-heading"><span className="purchase-panel-icon nequi-panel-icon">N</span><div><span>PASO 3 DE 3</span><h2 id="nequi-title">Paga con Nequi</h2></div></div>
    {countdown.remainingSeconds !== null && <div className={`reservation-timer ${countdown.expired ? "expired" : ""}`}><Clock3 size={16} /><span>{countdown.expired ? "La reserva venció" : "Tiempo para completar el pago"}</span><b>{countdown.label}</b></div>}
    {countdown.expired && <div className="feedback-banner error"><XCircle size={15} />El tiempo de reserva terminó. Vuelve a elegir tus números.</div>}
    {reported && !countdown.expired && <div className="feedback-banner success"><CheckCircle2 size={16} />Pago reportado por WhatsApp. <b>{BRAND_NAME}</b> verificará tu comprobante y confirmará tus números en el sistema.</div>}
    <div className="nequi-payment-card">
      <div className="nequi-reserved-numbers"><span>NÚMEROS APARTADOS</span><b>{numbers.map((number) => String(number).padStart(2, "0")).join(" · ")}</b></div>
      <div className="nequi-payment-brand"><span className="nequi-brand-icon">N</span><span>TRANSFERENCIA NEQUI</span></div>
      <span className="nequi-payment-label">Envía a este número</span>
      <div className="nequi-copy-row"><b>{raffle.nequi_numero}</b><button type="button" onClick={() => void copy(raffle.nequi_numero.replace(/\D/g, ""), "phone")} aria-label="Copiar número Nequi">{copied === "phone" ? <Check size={16} /> : <Clipboard size={16} />}<span>{copied === "phone" ? "¡Copiado!" : "Copiar"}</span></button></div>
      <div className="nequi-holder"><span>TITULAR</span><b>{raffle.nequi_titular}</b></div>
      <div className="nequi-amount-block"><span>VALOR EXACTO</span><div><b>{formatCop(total)}</b><button type="button" onClick={() => void copy(String(Math.round(total)), "amount")} aria-label="Copiar valor">{copied === "amount" ? <Check size={15} /> : <Clipboard size={15} />}</button></div></div>
      <div className="nequi-holder"><span>LOTERÍA EN JUEGO</span><b>{formatScheduleLabel(raffle)}</b></div>
      <div className="nequi-holder"><span>COMPRADOR / REFERENCIA</span><b>{buyerName} · {orderId.slice(0, 8).toUpperCase()}</b></div>
    </div>
    {countdown.expired ? <button className="button-primary nequi-open-button" type="button" onClick={onChooseAgain}><XCircle size={16} /> Reserva vencida — Elegir otros números</button> : <>
      <a className="button-primary nequi-open-button" href="https://www.nequi.com.co/" target="_blank" rel="noopener noreferrer" onClick={openNequi}><Smartphone size={17} /> Ir a Nequi para pagar <ExternalLink size={15} /></a>
      <div className="nequi-guide"><b>¿Cómo pagar?</b><ol><li>Abre Nequi en tu celular.</li><li>Envía el valor exacto al número indicado.</li><li>Vuelve y marca “Ya realicé el pago” para avisar a {BRAND_NAME} por WhatsApp.</li><li>{BRAND_NAME} verificará el comprobante y confirmará tus números.</li></ol></div>
      <button type="button" className="whatsapp-proof-button whatsapp-proof-button-report" onClick={reportPayment} disabled={reported}><MessageCircle size={16} /> {reported ? "Pago reportado (en verificación)" : `Ya realicé el pago / Enviar comprobante a ${BRAND_NAME}`}</button>
      <p className="nequi-verify-note"><CheckCircle2 size={14} /> Tu pago queda <b>en verificación</b> hasta que {BRAND_NAME} lo confirme en el panel.</p>
    </>}
  </section>;
}
