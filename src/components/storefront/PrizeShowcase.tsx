import { Award, Medal, Sparkles, Trophy, Gift } from "lucide-react";
import type { Raffle } from "@/domain/entities/raffle";
import { formatCop, formatScheduleLabel } from "@/lib/formatters";
import { getPrizeLabel } from "@/lib/brand";

const exampleDigits = ["4", "5", "2", "3"];

export default function PrizeShowcase({ raffle }: { raffle: Raffle }) {
  const isPhysical = raffle.tipo_premio === "fisico";
  const prizeLabel = getPrizeLabel(raffle);
  const prizes = isPhysical
    ? [
        { title: "PREMIO PRINCIPAL", amount: raffle.premio_total, description: prizeLabel, start: 2, icon: Gift, tone: "gold" as const },
        { title: "CÓMO GANAS", amount: 0, description: "Tu número debe coincidir con las últimas 2 cifras de la lotería en juego.", start: 2, icon: Trophy, tone: "silver" as const },
        { title: "LOTERÍA DEL MOMENTO", amount: 0, description: formatScheduleLabel(raffle), start: 1, icon: Sparkles, tone: "bronze" as const },
      ]
    : [
        { title: "PREMIO MAYOR", amount: raffle.premio_mayor, description: "Tu número sale en las 2 últimas cifras", start: 2, icon: Trophy, tone: "gold" as const },
        { title: "CIFRAS DEL MEDIO", amount: raffle.premio_medio, description: "Tu número sale en las 2 cifras del medio", start: 1, icon: Medal, tone: "silver" as const },
        { title: "DOS PRIMERAS CIFRAS", amount: raffle.premio_primeras, description: "Tu número sale en las 2 primeras cifras", start: 0, icon: Award, tone: "bronze" as const },
      ];

  return <section className="prize-showcase" aria-labelledby="prizes-title">
    <div className="prize-section-heading"><span className="section-kicker auri-badge-tres-formas-3d">{isPhysical ? "PREMIO ESPECIAL" : "TRES FORMAS DE GANAR"}</span><h2 id="prizes-title">Premios<span>.</span></h2></div>
    <div className="prize-total-banner"><span className="prize-coin"><Sparkles size={20} /></span><div><span>{isPhysical ? "PREMIO FÍSICO" : "PREMIO TOTAL"}</span><b>{isPhysical ? prizeLabel : formatCop(raffle.premio_total)}</b><small>{isPhysical ? (raffle.premio_total > 0 ? `Valor referencia ${formatCop(raffle.premio_total)} · Un número puede ganar` : "Un solo número puede ganarlo") : "Con un solo número puedes ganar"}</small></div></div>
    <div className="prize-mode-grid">
      {prizes.map(({ title, amount, description, start, icon: Icon, tone }, index) => <article className={`prize-mode-card ${tone}`} key={title} style={{ "--prize-order": index } as React.CSSProperties}>
        <div className="prize-mode-heading"><span><Icon size={16} /></span><b>{title}</b></div>
        <strong className="prize-mode-amount">{amount > 0 ? formatCop(Number(amount)) : (title === "LOTERÍA DEL MOMENTO" ? "En juego" : "¡Mucha suerte!")}</strong>
        <p>{description}</p>
        <div className="digit-example" aria-label={`Ejemplo de cuatro cifras; coinciden las cifras ${start + 1} y ${start + 2}`}>
          {exampleDigits.map((digit, indexDigit) => <span className={indexDigit === start || indexDigit === start + 1 ? "match" : ""} key={`${digit}-${indexDigit}`}>{digit}</span>)}
        </div>
      </article>)}
    </div>
  </section>;
}
