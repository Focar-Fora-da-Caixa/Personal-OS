import { ActionLink } from "@/components/ui/action-link";
import { Award, ArrowUpRight } from "lucide-react";
import { progression } from "../domain";
export function ProgressionSummary({ days, linked = true, compact = false }: { days: number; linked?: boolean; compact?: boolean }) {
  const value = progression(days);
  return <div className={`progression-summary${compact ? " is-compact" : ""}`}><div className="progression-current"><span className="progression-emblem" aria-hidden="true"><Award size={23} /></span><div><span className="muted">Nível {value.level}{compact ? ` · ${value.xp} XP` : ""}</span><strong>{value.title}</strong></div>{linked && <ActionLink indicator={false}  href="/progress" aria-label="Ver minha evolução"><ArrowUpRight size={18} aria-hidden="true" /></ActionLink>}</div>{!compact && <div className="progression-caption"><span>{value.xp} XP</span><span>{value.next ? `${value.next.remaining} ${value.next.remaining === 1 ? "dia ativo" : "dias ativos"} até o nível ${value.level + 1}` : "Todos os marcos atuais alcançados"}</span></div>}<progress value={value.progress} max={100} aria-label="Progresso até o próximo nível" /></div>;
}
