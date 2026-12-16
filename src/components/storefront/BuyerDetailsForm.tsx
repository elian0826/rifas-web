import { ArrowLeft, ArrowRight, LoaderCircle, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Raffle } from "@/domain/entities/raffle";
import { formatTicketNumber } from "@/domain/rules/raffle-rules";
import { formatCop } from "@/lib/formatters";
import { BRAND_NAME } from "@/lib/brand";

const NAME_ALLOWED = /^[A-Za-zÁÉÍÓÚÑáéíóúñ\s]+$/;

export default function BuyerDetailsForm({
  raffle,
  numbers,
  total,
  name,
  phone,
  error,
  submitting,
  onNameChange,
  onPhoneChange,
  onBack,
  onSubmit,
}: {
  raffle: Raffle;
  numbers: number[];
  total: number;
  name: string;
  phone: string;
  error: string;
  submitting: boolean;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onBack: () => void;
  onSubmit: (buyer: { name: string; phone: string }) => void;
}) {
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const nameValid = NAME_ALLOWED.test(name) && name.trim().length >= 3;
  const phoneDigits = phone.replace(/\D/g, "");
  const phoneValid = phoneDigits.length === 10;
  useEffect(() => { nameInputRef.current?.focus({ preventScroll: true }); }, []);
  return <section className="purchase-panel buyer-panel" id="buyer-step" aria-labelledby="buyer-title">
    <button className="text-back-button" type="button" onClick={onBack}><ArrowLeft size={15} /> Cambiar números</button>
    <div className="purchase-panel-heading"><span className="purchase-panel-icon"><UserRound size={18} /></span><div><span>PASO 2 DE 3</span><h2 id="buyer-title">Tus datos</h2></div></div>
    <div className="buyer-number-summary"><span>{numbers.map(formatTicketNumber).join(" · ")}</span><b>{formatCop(total)}</b></div>
    {error && <div className="feedback-banner error" role="alert">{error}</div>}
    <form className="booking-form buyer-form" onSubmit={(event) => { event.preventDefault(); onSubmit({ name, phone }); }}>
      <div className="buyer-form-field">
        <label htmlFor="buyer-name">Nombre completo</label>
        <input
          id="buyer-name"
          required
          autoComplete="name"
          inputMode="text"
          value={name}
          onChange={(event) => onNameChange(event.target.value.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ\s]/g, ""))}
          placeholder="Como aparece en tu documento"
        />
        {!nameValid && <span id="buyer-name-help" className="field-error">{name.length > 0 && !nameValid ? "Escribe tu nombre completo: mínimo 3 letras, solo letras y espacios." : "Solo letras y espacios."}</span>}
      </div>
      <div className="buyer-form-field">
        <label htmlFor="buyer-phone">Celular / WhatsApp</label>
        <input
          id="buyer-phone"
          required
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="tel"
          value={phone}
          onChange={(event) => onPhoneChange(event.target.value.replace(/\D/g, ""))}
          placeholder="300 123 4567"
        />
        {!phoneValid && <span id="buyer-phone-help" className="field-error">{phone.length > 0 && !phoneValid ? "El celular debe tener exactamente 10 dígitos." : "Ejemplo: 3001234567"}</span>}
      </div>
      <div className="payment-hint"><span className="nequi-mark">N</span><span>Nequi <b>{raffle.nequi_numero}</b> · {raffle.nequi_titular}</span></div>
      <p className="buyer-consent"><ShieldCheck size={13} /> Confirmo que soy una persona adulta y participar de forma responsable, respetando las reglas de convivencia de {BRAND_NAME}.</p>
      <button type="submit" className="button-primary buyer-submit" disabled={submitting}>{submitting ? <><LoaderCircle size={17} className="spin" /> Apartando tus números...</> : <>Reservar e ir a Nequi <ArrowRight size={17} /></>}</button>
      <p className="buyer-consent"><Smartphone size={13} /> Al confirmar se guardan tus números y continúas al pago por Nequi.</p>
    </form>
  </section>;
}



