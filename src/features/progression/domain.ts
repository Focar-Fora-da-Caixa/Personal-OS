export const XP_PER_ACTIVE_DAY = 10;
export const personalRanks = [
  { days: 0, title: "Primeiros passos" }, { days: 3, title: "Em movimento" }, { days: 7, title: "Criando ritmo" }, { days: 14, title: "Construindo constância" }, { days: 30, title: "Caminho firme" }, { days: 60, title: "Jornada contínua" }, { days: 100, title: "Longa caminhada" }, { days: 180, title: "Novos horizontes" },
] as const;
export function progression(activeDays: number) {
  const days = Number.isSafeInteger(activeDays) && activeDays > 0 ? activeDays : 0;
  const index = personalRanks.findLastIndex(rank => days >= rank.days), rank = personalRanks[index], next = personalRanks[index + 1];
  return { days, level: index + 1, title: rank.title, xp: days * XP_PER_ACTIVE_DAY, next: next ? { title: next.title, days: next.days, remaining: next.days - days, xp: next.days * XP_PER_ACTIVE_DAY } : null, progress: next ? Math.min(100, Math.floor((days - rank.days) / (next.days - rank.days) * 100)) : 100, ranks: personalRanks.map((item, position) => ({ ...item, level: position + 1, reached: days >= item.days, current: position === index })) };
}
