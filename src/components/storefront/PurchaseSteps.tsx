import { Check, CreditCard, UserRound, Ticket } from "lucide-react";
import type { ReactNode } from "react";

const steps = [
  { number: 1, title: "Elige", icon: Ticket },
  { number: 2, title: "Tus datos", icon: UserRound },
  { number: 3, title: "Paga", icon: CreditCard },
];

export default function PurchaseSteps({ current, onStep }: { current: 1 | 2 | 3; onStep?: (step: 1 | 2 | 3) => void }) {
  const nodes: ReactNode[] = [];
  steps.forEach(({ number, title, icon: Icon }, index) => {
    const completed = number < current;
    const active = number === current;
    const content = <><span className="purchase-step-icon">{completed ? <Check size={14} /> : <Icon size={14} />}</span><span>{title}</span></>;
    const step = onStep && completed
      ? <button className={`purchase-step ${active ? "active" : ""} completed`} type="button" onClick={() => onStep(number as 1 | 2 | 3)}>{content}</button>
      : <span className={`purchase-step ${active ? "active" : ""} ${completed ? "completed" : ""}`} aria-current={active ? "step" : undefined}>{content}</span>;
    nodes.push(<div className="purchase-step-sequence" key={number}>{step}</div>);
    if (index < steps.length - 1) {
      nodes.push(<span key={`line-${number}`} className={`purchase-step-line ${number < current ? "filled" : ""}`} />);
    }
  });
  return <nav className="purchase-steps" aria-label="Pasos de compra">{nodes}</nav>;
}
