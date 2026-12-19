import { z } from "zod";

export const removalKinds = ["guide-step", "identity-trait", "day-flow-template", "day-flow", "drive-shortcut", "drive-group", "skill", "study-session", "skill-resource", "task", "project", "goal", "habit", "task-rule", "review", "area", "daily-plan", "weekly-plan", "account", "category", "entry", "budget", "finance-rule", "plan-line", "habit-log", "habit-pause", "journal"] as const;
export type RemovalKind = typeof removalKinds[number];
export const removalInfo: Record<RemovalKind, { label: string; impact: string }> = {
  "guide-step": { label: "Etapas do guia", impact: "Remove a confirmação, adiamento ou decisão de pular esta etapa. Planejamentos, tarefas, hábitos e revisões são preservados." },
  "identity-trait": { label: "Qualidades da identidade", impact: "Remove a qualidade e seus vínculos. Valores, metas e hábitos são preservados." },
  "day-flow-template": { label: "Modelo do roteiro", impact: "Remove o modelo. Os roteiros já aplicados a cada dia são preservados." },
  "day-flow": { label: "Roteiros diários", impact: "Remove os blocos desta data. Tarefas, hábitos e seus registros são preservados." },
  "drive-shortcut": { label: "Atalhos do Drive", impact: "Remove o atalho local e seus vínculos. O arquivo ou pasta original no Google Drive permanece intacto." },
  "drive-group": { label: "Grupos de arquivos", impact: "Remove o grupo local. Seus atalhos continuam existindo, sem grupo; os arquivos originais são preservados." },
  skill: { label: "Habilidades", impact: "Exclui a habilidade, suas sessões de estudo, materiais e vínculos. Metas, hábitos e projetos são preservados." },
  "study-session": { label: "Sessões de estudo", impact: "Exclui a sessão e atualiza o tempo estudado e os dias ativos. A habilidade é preservada." },
  "skill-resource": { label: "Materiais de estudo", impact: "Remove o link da habilidade. O arquivo original permanece intacto." },
  journal: { label: "Registros do diário", impact: "Exclui o registro e seus vínculos. Dias, áreas, metas, projetos e revisões são preservados." },
  task: { label: "Tarefas", impact: "Exclui a tarefa, seu histórico e sua presença nas prioridades do dia e da semana." },
  project: { label: "Projetos", impact: "Exclui o projeto e seus vínculos com metas. As tarefas e séries continuam existindo, sem este projeto." },
  goal: { label: "Metas", impact: "Exclui a meta, seus vínculos e o histórico de progresso. Projetos, tarefas e hábitos continuam existindo." },
  habit: { label: "Hábitos", impact: "Exclui o hábito, todas as regras, pausas e registros de execução. Os indicadores serão atualizados." },
  "task-rule": { label: "Séries de tarefas", impact: "Interrompe a geração e exclui o modelo. As tarefas já criadas são preservadas como tarefas independentes." },
  review: { label: "Revisões", impact: "Exclui a revisão e todas as versões anteriores da reflexão. Os planejamentos e as tarefas são preservados." },
  area: { label: "Áreas da vida", impact: "Exclui uma área sem vínculos. Mova antes os registros vinculados, inclusive arquivados. Mantenha pelo menos uma área ativa." },
  "daily-plan": { label: "Planejamentos diários", impact: "Exclui as notas e prioridades deste dia. As tarefas continuam nas respectivas datas." },
  "weekly-plan": { label: "Planejamentos semanais", impact: "Exclui as notas e prioridades desta semana. Tarefas e revisões continuam existindo." },
  account: { label: "Contas financeiras", impact: "Exclui uma conta sem lançamentos, transferências ou séries. Resolva esses vínculos antes; arquivar também é uma opção." },
  category: { label: "Categorias financeiras", impact: "Exclui uma categoria sem lançamentos, orçamentos ou séries. Resolva esses vínculos antes." },
  entry: { label: "Lançamentos e transferências", impact: "Exclui o lançamento e seu histórico, recalculando os saldos. Em transferências, exclui a operação completa nas duas contas." },
  budget: { label: "Orçamentos", impact: "Exclui o limite mensal desta categoria. Os lançamentos são preservados." },
  "finance-rule": { label: "Séries financeiras", impact: "Interrompe a geração e exclui o modelo. Os lançamentos já gerados são preservados como lançamentos independentes." },
  "plan-line": { label: "Itens do planejamento financeiro", impact: "Exclui o item e seus valores em todos os meses do app. A planilha original do Google permanece intacta." },
  "habit-log": { label: "Registros de hábitos", impact: "Exclui somente a execução nesta data e atualiza o progresso do hábito." },
  "habit-pause": { label: "Pausas de hábitos", impact: "Exclui esta pausa. O hábito volta a seguir suas regras nesse período." },
};
export const removalInput = z.object({ kind: z.enum(removalKinds), id: z.uuid(), token: z.string().regex(/^[a-f0-9]{64}$/), confirm: z.literal("yes") });
