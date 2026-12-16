"use client";

import {
  BadgeCheck,
  CircleHelp,
  LoaderCircle,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  TicketCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CampaignHero from "@/components/storefront/CampaignHero";
import ReservationConfirmation from "@/components/storefront/ReservationConfirmation";
import BuyerDetailsForm from "@/components/storefront/BuyerDetailsForm";
import NequiPaymentPanel from "@/components/storefront/NequiPaymentPanel";
import PurchaseSteps from "@/components/storefront/PurchaseSteps";
import PrizeShowcase from "@/components/storefront/PrizeShowcase";
import RaffleSidebar from "@/components/storefront/RaffleSidebar";
import SiteHeader from "@/components/storefront/SiteHeader";
import SoldOutBanner from "@/components/storefront/SoldOutBanner";
import TicketPicker from "@/components/storefront/TicketPicker";
import { getReservationExpiry, isSupabaseConfigured, reserveRaffleNumbers } from "@/application/use-cases/raffles";
import { usePublicRaffleInventory } from "@/features/sorteos/hooks/usePublicRaffleInventory";
import { errorMessage } from "@/lib/errors";
import { buyerSchema } from "@/domain/rules/schemas";
import { calculateRaffleTotal, chooseLuckyNumbers, formatTicketNumber, validateTicketSelection } from "@/domain/rules/raffle-rules";
import { buildWhatsappUrl, formatPaymentProofMessage } from "@/features/whatsapp/services/messages";
import { formatCop } from "@/lib/formatters";
import { BRAND_FULL, BRAND_NAME, parseRulesText } from "@/lib/brand";

type Feedback = { kind: "success" | "error"; message: string } | null;
type Confirmation = { proofUrl: string; expiresAt: string | null; total: number; numbers: number[]; orderId: string; buyerName: string; buyerPhone: string } | null;

function notifyReservationInBackground(payload: Record<string, unknown>) {
  void fetch("/api/notificar-reserva", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Integración externa pendiente: no bloquear la reserva ni el paso a pago.
  });
}

export default function RaffleHome() {
  const [submitting, setSubmitting] = useState(false);
  const [purchaseStep, setPurchaseStep] = useState<1 | 2 | 3>(1);
  const [buyer, setBuyer] = useState({ name: "", phone: "" });
  const [reservationError, setReservationError] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [showLimitModal, setShowLimitModal] = useState(false);

  useEffect(() => {
    if (!showLimitModal) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") setShowLimitModal(false); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLimitModal]);
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [paymentReported, setPaymentReported] = useState(false);
  const { raffles, tickets, activeRaffleId, setActiveRaffleId, selectedNumbers, setSelectedNumbers, changedNumbers, availabilityByRaffle, loadingRaffles, loadingTickets, raffleError, refreshTickets } = usePublicRaffleInventory();
  const raffle = raffles.find((item) => item.id === activeRaffleId) ?? null;
  const raffleTickets = useMemo(() => activeRaffleId ? tickets.filter((ticket) => ticket.sorteo_id === activeRaffleId) : [], [activeRaffleId, tickets]);
  const ticketMap = useMemo(() => new Map(raffleTickets.map((ticket) => [Number(ticket.numero), ticket.estado])), [raffleTickets]);
  const ticketsLoading = loadingTickets;
  const activeSelected = selectedNumbers.filter((number) => ticketMap.get(number) === "libre").slice(0, raffle?.max_por_persona ?? 0);
  const availableCount = raffleTickets.filter((ticket) => ticket.estado === "libre").length;
  const total = raffle ? calculateRaffleTotal(activeSelected, Number(raffle.precio_numero)) : 0;
  const soldOut = raffleTickets.length === 100 && availableCount === 0;
  const rules = useMemo(() => parseRulesText(raffle?.reglas_texto ?? ""), [raffle?.reglas_texto]);

  function handleSelectRaffle(id: string) {
    if (id === activeRaffleId) return;
    setActiveRaffleId(id);
    setSelectedNumbers([]);
    setConfirmation(null);
    setReservationError("");
    setPaymentReported(false);
    setPurchaseStep(1);
    setFeedback(null);
    window.setTimeout(() => {
      const el = document.getElementById("sorteos");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function toggleTicket(number: number) {
    if (ticketMap.get(number) !== "libre" || submitting) return;
    setFeedback(null);
    const currentAvailable = activeSelected;
    if (currentAvailable.includes(number)) {
      setSelectedNumbers(currentAvailable.filter((item) => item !== number));
      return;
    }
    if (currentAvailable.length >= Number(raffle?.max_por_persona ?? 0)) {
      setShowLimitModal(true);
      return;
    }
    setSelectedNumbers([...currentAvailable, number].sort((a, b) => a - b));
  }

  function chooseLucky() {
    if (!raffle) return;
    const available = raffleTickets.filter((ticket) => ticket.estado === "libre").map((ticket) => Number(ticket.numero));
    const remaining = Math.max(0, raffle.max_por_persona - activeSelected.length);
    const luckyNumbers = chooseLuckyNumbers(available.filter((number) => !activeSelected.includes(number)), Math.min(1, remaining));
    setSelectedNumbers([...activeSelected, ...luckyNumbers].sort((a, b) => a - b));
    if (luckyNumbers.length === 0) setFeedback({ kind: "error", message: "No hay más números libres para agregar a tu selección." });
  }

  function goToNequiPayment() {
    if (raffle?.nequi_numero) {
      try { void navigator.clipboard.writeText(raffle.nequi_numero.replace(/\D/g, "")); } catch { /* ignore */ }
    }
    try { window.location.href = "nequi://"; } catch { /* ignore */ }
    window.setTimeout(() => { window.open("https://www.nequi.com.co/", "_blank", "noopener,noreferrer"); }, 350);
    setConfirmation(null);
    setSelectedNumbers([]);
    setReservationError("");
    setPaymentReported(false);
    setPurchaseStep(1);
    setFeedback({ kind: "success", message: "Reserva guardada. Completa el pago en Nequi y, si quieres, puedes elegir otros números o eventos disponibles." });
    if (raffle?.id) void refreshTickets(raffle.id).catch(() => undefined);
    window.setTimeout(() => {
      const el = document.getElementById("boletas");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  }

  async function submitReservation(buyerDetails: { name: string; phone: string }) {
    if (!isSupabaseConfigured() || !raffle) return;
    const buyerValidation = buyerSchema.safeParse(buyerDetails);
    const selectionError = validateTicketSelection(activeSelected, Number(raffle.max_por_persona), raffleTickets);
    const amountError = Number(raffle.precio_numero) > 0 ? null : "El valor de la boleta no es válido. Contacta al administrador.";
    const validationError = (buyerValidation.success ? null : buyerValidation.error.issues[0]?.message) ?? selectionError ?? amountError;
    if (validationError) {
      setReservationError(validationError);
      return;
    }

    const selectedNow = [...activeSelected];
    setSubmitting(true);
    setReservationError("");
    try {
      const reservation = await reserveRaffleNumbers({
        raffleId: raffle.id,
        numbers: selectedNow,
        buyer: buyerDetails,
      });
      const expiresAt = await getReservationExpiry(reservation.orderId).catch(() => reservation.expiresAt ?? null);
      const totalToPay = calculateRaffleTotal(selectedNow, Number(raffle.precio_numero));
      const proofMessage = formatPaymentProofMessage({ raffle, numbers: selectedNow, total: totalToPay, buyerName: buyerDetails.name, buyerPhone: buyerDetails.phone, orderId: reservation.orderId });
      const proofUrl = raffle.whatsapp_admin ? buildWhatsappUrl(raffle.whatsapp_admin, proofMessage) : "";
      setConfirmation({ proofUrl, expiresAt, total: totalToPay, numbers: selectedNow, orderId: reservation.orderId, buyerName: buyerDetails.name, buyerPhone: buyerDetails.phone });
      setBuyer(buyerDetails);
      setSelectedNumbers([]);
      setPaymentReported(false);
      setPurchaseStep(3);
      setFeedback({ kind: "success", message: "¡Números apartados! Revisa la confirmación y continúa al pago por Nequi." });

      notifyReservationInBackground({
        orderId: reservation.orderId,
        raffleId: raffle.id,
        raffleTitle: raffle.titulo,
        loteria: raffle.loteria_hora ?? "",
        numbers: selectedNow,
        total: totalToPay,
        buyerName: buyerDetails.name,
        buyerPhone: buyerDetails.phone,
        expiresAt,
        nequiNumero: raffle.nequi_numero,
        nequiTitular: raffle.nequi_titular,
      });

      void refreshTickets(raffle.id).catch(() => undefined);
    } catch (error) {
      const latest = await refreshTickets(raffle.id).catch(() => []);
      const latestTickets = Array.isArray(latest) ? latest : raffleTickets;
      const latestMap = new Map(latestTickets.map((ticket) => [Number(ticket.numero), ticket.estado]));
      const conflicts = selectedNow.filter((number) => latestMap.get(number) !== "libre");
      const conflictText = conflicts.length ? ` Los números que ya no están disponibles son: ${conflicts.map((n) => formatTicketNumber(n)).join(", ")}.` : "";
      setReservationError(`No pudimos reservar tus números: ${errorMessage(error)}.${conflictText} Actualizamos la disponibilidad en tiempo real para que elijas otros.`);
      setFeedback({ kind: "error", message: conflicts.length ? `El número ${conflicts.map((n) => formatTicketNumber(n)).join(", ")} ya fue tomado por otra persona. Actualizamos la disponibilidad; elige otro número disponible.` : "No se pudo completar la reserva. Revisa la disponibilidad actualizada e inténtalo de nuevo." });
      if (conflicts.length) {
        setSelectedNumbers((current) => current.filter((number) => !conflicts.includes(number)));
        setPurchaseStep(1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function startNewSelection() {
    setSelectedNumbers([]);
    setReservationError("");
    setPurchaseStep(1);
    setFeedback(null);
    setConfirmation(null);
    setPaymentReported(false);
  }

  return <main className="public-shell auri-3d-app auri-fondo-claro-3d">
    <SiteHeader />
    <div className="public-content">
      {feedback && <div className={`feedback-banner ${feedback.kind}`} role="status">{feedback.kind === "success" ? <Sparkles size={16} /> : <CircleHelp size={16} />}{feedback.message}<button aria-label="Cerrar aviso" onClick={() => setFeedback(null)}><X size={15} /></button></div>}
      {loadingRaffles ? (
        <div className="empty-state"><LoaderCircle className="spin" size={28} /><p>Cargando eventos de {BRAND_NAME}...</p></div>
      ) : !isSupabaseConfigured() ? (
        <div className="empty-state"><LockKeyhole size={26} /><h1>Conecta tu plataforma</h1><p>Configura las variables públicas de Supabase para publicar los eventos de {BRAND_NAME}.</p><Link href="/admin">Ir al panel</Link></div>
      ) : !raffle && raffleError ? (
        <div className="empty-state"><CircleHelp size={30} /><h1>No pudimos cargar el evento</h1><p>Revisa la conexión con Supabase e inténtalo de nuevo.</p></div>
      ) : !raffle ? (
        <div className="empty-state"><TicketCheck size={30} /><h1>Pronto habrá un nuevo evento</h1><p>{BRAND_NAME} publicará un nuevo sorteo en breve. Vuelve en un momento.</p></div>
      ) : (
        <>
          <div className="raffle-layout">
            <div className="raffle-main-column">
              <CampaignHero raffle={raffle} raffles={raffles} availabilityByRaffle={availabilityByRaffle} onSelectRaffle={handleSelectRaffle} />
              <PurchaseSteps current={purchaseStep} onStep={purchaseStep === 2 ? () => setPurchaseStep(1) : undefined} />
              {raffleTickets.length === 0 && !ticketsLoading && <div className="ticket-loading">No encontramos boletas en este evento. Verifica el inventario en Supabase.</div>}
              {soldOut && <SoldOutBanner imageUrl={raffle.banner_agotado_url} />}
              {purchaseStep === 1 && raffles.filter((r) => r.id !== raffle.id).length > 0 && <div className="other-raffles-banner">
                <div className="other-raffles-banner-head">
                  <span className="section-kicker">TAMBIÉN DISPONIBLE HOY</span>
                  <p>Hay más sorteos activos. Cambia de tablero cuando quieras.</p>
                </div>
                <div className="other-raffles-banner-list">
                  {raffles.filter((r) => r.id !== raffle.id).map((item) => {
                    const free = availabilityByRaffle[item.id]?.free;
                    return <button key={item.id} type="button" className="other-raffle-card" onClick={() => { handleSelectRaffle(item.id); window.setTimeout(() => { const el = document.getElementById("boletas"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120); }}>
                      <div className="other-raffle-card-media">
                        {item.logo_url ? <img src={item.logo_url} alt={item.titulo} /> : <span className="other-raffle-card-fallback">AA</span>}
                      </div>
                      <div className="other-raffle-card-body">
                        <span className="other-raffle-card-kicker">{item.tipo_premio === "fisico" ? "Premio físico" : "Premio en dinero"}</span>
                        <b>{item.titulo}</b>
                        <span>{formatCop(Number(item.precio_numero))} por número{typeof free === "number" ? ` · ${free} libres` : ""}</span>
                      </div>
                      <span className="other-raffle-card-cta">Cambiar a este sorteo</span>
                    </button>;
                  })}
                </div>
              </div>}
              {purchaseStep === 1 && <TicketPicker
                availableCount={availableCount}
                totalCount={raffleTickets.length || 100}
                maxPerPerson={raffle.max_por_persona}
                statuses={ticketMap}
                changedNumbers={changedNumbers}
                selected={activeSelected}
                total={total}
                loading={ticketsLoading}
                onLuckyPick={chooseLucky}
                onClear={() => setSelectedNumbers([])}
                onToggle={toggleTicket}
              />}
              {purchaseStep === 2 && <BuyerDetailsForm raffle={raffle} numbers={activeSelected} total={total} name={buyer.name} phone={buyer.phone} error={reservationError} submitting={submitting} onNameChange={(name) => setBuyer((current) => ({ ...current, name }))} onPhoneChange={(phone) => setBuyer((current) => ({ ...current, phone }))} onBack={() => setPurchaseStep(1)} onSubmit={(details) => void submitReservation(details)} />}
              {purchaseStep === 3 && confirmation && <NequiPaymentPanel raffle={raffle} numbers={confirmation.numbers} total={confirmation.total} expiresAt={confirmation.expiresAt} whatsappUrl={confirmation.proofUrl} buyerName={confirmation.buyerName} orderId={confirmation.orderId} reported={paymentReported} onChooseAgain={startNewSelection} onReported={() => { setPaymentReported(true); setFeedback({ kind: "success", message: "Pago reportado por WhatsApp. Aura Argumedo verificará y confirmará tu pago en el sistema." }); }} />}
              {purchaseStep === 3 && <div className="after-payment-actions"><button type="button" className="admin-outline-button" onClick={startNewSelection}>Elegir más números disponibles</button></div>}
            </div>
            {purchaseStep === 1 && <RaffleSidebar raffle={raffle} selected={activeSelected} total={total} onContinue={() => { setReservationError(""); setPurchaseStep(2); setFeedback(null); requestAnimationFrame(() => { document.getElementById("buyer-step")?.scrollIntoView({ behavior: "smooth", block: "start" }); }); }} />}
          </div>

          {purchaseStep === 3 && confirmation && raffle && <ReservationConfirmation raffle={raffle} buyerName={confirmation.buyerName} buyerPhone={confirmation.buyerPhone} numbers={confirmation.numbers} total={confirmation.total} orderId={confirmation.orderId} expiresAt={confirmation.expiresAt ?? undefined} onClose={() => { setConfirmation(null); startNewSelection(); }} onGoToPayment={goToNequiPayment} onGoHome={() => { setConfirmation(null); startNewSelection(); window.scrollTo({ top: 0, behavior: "smooth" }); }} onSendProof={() => { const proofUrl = confirmation.proofUrl; if (proofUrl) window.open(proofUrl, "_blank", "noopener,noreferrer"); setPaymentReported(true); setFeedback({ kind: "success", message: "Comprobante listo para envío por WhatsApp. Aura Argumedo verificará y confirmará tu pago." }); setConfirmation(null); setPurchaseStep(3); window.setTimeout(() => { const el = document.getElementById("nequi-payment-panel"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120); }} />}

          <section className="rules-section" id="reglas" aria-labelledby="rules-title">
            <div className="rules-card">
              <div className="rules-heading auri-contenedor-esquina-3d">
                <span className="section-kicker auri-badge-esquina-3d">PARTICIPACIÓN RESPONSABLE</span>
                <h2 id="rules-title">Reglas del grupo<span>.</span></h2>
                <p className="rules-intro">{rules.intro || "Este es un grupo abierto donde participan personas adultas responsables de sus actos. Es un espacio para divertirnos jugando y sobre todo ganando. ¡Bienvenidos!"}</p>
              </div>
              <ol className="rules-list">
                {(rules.items.length ? rules.items : [
                  "No utilizar lenguaje obsceno.",
                  "Dirigirse con respeto a los otros integrantes del grupo.",
                  "No compartir pornografía, audios o fotos inapropiadas.",
                  "No se permite hablar de temas políticos.",
                  "Respetar las ideologías culturales, religiosas y sexuales de cada integrante.",
                  "No compartir contenido diferente.",
                  "Quien no cumpla con las anteriores mencionadas será expulsado del grupo.",
                ]).map((item, index) => <li key={`${index}-${item}`}><span className="rule-number">{index + 1}</span><span>{item}</span></li>)}
              </ol>
              <div className="rules-footer-note"><BadgeCheck size={16} /><span>Evento para <b>adultos responsables</b>. Juega con respeto, claridad y buena energía.</span></div>
            </div>
          </section>

          <PrizeShowcase raffle={raffle} />

          <section className="trust-strip auri-confianza-3d">
            <div><ShieldCheck size={20} /><span><b>Reserva segura</b><small>Guardado real en Supabase</small></span></div>
            <div><MessageCircle size={20} /><span><b>WhatsApp directo</b><small>Atención de {BRAND_NAME}</small></span></div>
            <div><LockKeyhole size={20} /><span><b>Pago confiable</b><small>Nequi al titular configurado</small></span></div>
          </section>

          {showLimitModal && <div className="store-limit-overlay" role="dialog" aria-modal="true" aria-label="Límite de selección" onClick={() => setShowLimitModal(false)}>
            <div className="store-limit-modal" onClick={(event) => event.stopPropagation()}>
              <button type="button" className="store-limit-close" aria-label="Cerrar" onClick={() => setShowLimitModal(false)}><X size={18} /></button>
              <div className="store-limit-icon" aria-hidden="true"><BadgeCheck size={22} /></div>
              <p className="store-limit-eyebrow">LÍMITE POR PERSONA</p>
              <h3 className="store-limit-title">Puedes elegir máximo 10 números por persona</h3>
              <p className="store-limit-copy">Ya seleccionaste el máximo permitido. Si quieres cambiar alguno, desmarca un número y luego elige otro.</p>
              <button type="button" className="store-limit-btn" onClick={() => setShowLimitModal(false)}>Entendido</button>
            </div>
          </div>}
        </>
      )}
    </div>
    <footer className="site-footer auri-footer-3d auri-footer-responsive-3d">
      <div className="site-footer-inner">
        <Link className="brand-lockup footer-brand" href="/"><span className="brand-mark auri-3d-logo"><span>AA</span></span><span className="brand-name">aura <b>{BRAND_FULL}</b></span></Link>
        <span className="auri-texto-negro-limpio">Hecho con cariño para compartir buena suerte. <b>Colombia</b></span>
        <Link className="auri-footer-badge-3d" href="/admin">Panel de administración</Link>
      </div>
    </footer>
  </main>;
}

