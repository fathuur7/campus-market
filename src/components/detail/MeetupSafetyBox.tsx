import { useId } from "react";
import { Eye, MapPin, ShieldCheck } from "lucide-react";

const SAFETY_TIPS = [
  {
    id: "public-spot",
    icon: MapPin,
    text: "Meet in a well-lit public campus spot such as the library or student union.",
  },
  {
    id: "inspect-first",
    icon: Eye,
    text: "Inspect the item in person before exchanging payment.",
  },
  {
    id: "keep-in-messages",
    icon: ShieldCheck,
    text: "Keep initial negotiations inside Campus Market messages.",
  },
] as const;

export function MeetupSafetyBox() {
  const titleId = useId();

  return (
    <aside className="mkt-safety-box" aria-labelledby={titleId}>
      <h2 id={titleId} className="mkt-safety-title">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>Campus meetup tips</span>
      </h2>

      <ul className="mkt-safety-list">
        {SAFETY_TIPS.map((tip) => {
          const Icon = tip.icon;
          return (
            <li key={tip.id} className="mkt-safety-item">
              <Icon size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{tip.text}</span>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
