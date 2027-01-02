import { z } from "zod";
import { habitInput, planInput } from "@/features/daily/domain";
import { areaInput, areaStateInput } from "@/features/areas/domain";
import { goalInput, projectInput, taskLinksInput, weekInput } from "@/features/planning/domain";
import { goalProgressInput } from "@/features/planning/goal-measurement";
import { scheduleInput, recurrenceInput } from "@/features/routines/domain";
import { traitInput, valueInput } from "@/features/identity/domain";
import { journalInput } from "@/features/journal/domain";
import { reviewInput } from "@/features/reviews/domain";
import { flowSaveInput, flowApplyInput, flowStateInput } from "@/features/day-flow/domain";
import { entryInput } from "@/features/finance/domain";

const read = (operationId: string, summary: string, query = "date") => ({
  get: { operationId, summary, parameters: [{ name: query, in: "query", schema: { type: "string" } }], responses: { "200": { description: "Registros próprios" } } },
});
function write(method: "post" | "patch" | "put", operationId: string, summary: string, schema: z.ZodType, id = false) {
  return { [method]: { operationId, summary, parameters: [
    ...(id ? [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }] : []),
    { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", minLength: 8, maxLength: 128 } },
  ], requestBody: { required: true, content: { "application/json": { schema: z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) } } }, responses: { "200": { description: "Alteração registrada" }, "400": { description: "Entrada inválida" }, "403": { description: "Permissão insuficiente" }, "409": { description: "Conflito de versão" } } } };
}
export const resourcePaths = {
  "/plans/day": { ...read("read_day_plan","Consultar planejamento do dia"), ...write("put","save_day_plan","Salvar prioridades do dia",planInput) },
  "/plans/week": { ...read("read_week_plan","Consultar planejamento da semana"), ...write("put","save_week_plan","Salvar prioridades semanais",weekInput) },
  "/goals": { ...read("list_goals","Consultar metas"), ...write("post","create_goal","Criar meta",goalInput) },
  "/goals/{id}": write("patch","edit_goal","Editar ou arquivar meta",goalInput,true),
  "/goals/{id}/measurements": write("post","measure_goal","Registrar progresso da meta",goalProgressInput,true),
  "/projects": { ...read("list_projects","Consultar projetos"), ...write("post","create_project","Criar projeto",projectInput) },
  "/projects/{id}": write("patch","edit_project","Editar ou arquivar projeto",projectInput,true),
  "/areas": { ...read("list_areas","Consultar áreas"), ...write("post","create_area","Criar área",areaInput) },
  "/areas/{id}": write("patch","edit_area","Editar área",areaInput,true),
  "/areas/{id}/archive": write("post","archive_area","Arquivar ou restaurar área",areaStateInput,true),
  "/qualities": { ...read("read_identity","Consultar identidade e valores"), ...write("post","create_quality","Criar qualidade",traitInput) },
  "/qualities/{id}": write("patch","edit_quality","Editar qualidade",traitInput,true),
  "/tasks/{id}/links": write("patch","edit_task_links","Alterar vínculos da tarefa",taskLinksInput,true),
  "/recurrences": { ...read("list_recurrences","Consultar séries recorrentes"), ...write("post","create_recurrence","Criar série recorrente",recurrenceInput) },
  "/journal": { ...read("list_journal","Consultar diário com escopo journal"), ...write("post","save_journal","Salvar diário com escopo journal",journalInput) },
  "/reviews": { ...read("list_reviews","Consultar revisões com escopo journal"), ...write("post","save_review","Salvar revisão com escopo journal",reviewInput) },
  "/day-script": { ...read("read_day_script","Consultar roteiro"), ...write("put","save_day_script","Salvar roteiro",flowSaveInput) },
  "/day-script/apply": write("post","apply_day_script","Aplicar modelo ao dia",flowApplyInput),
  "/day-script/state": write("post","update_day_script_block","Alterar estado de bloco",flowStateInput),
  "/values/{id}": write("patch","edit_value","Editar valor pessoal",valueInput,true),
  "/finance/categories": read("list_finance_categories","Consultar categorias com escopo finance"),
  "/finance/accounts": read("list_finance_accounts","Consultar contas com escopo finance"),
  "/finance/transactions": { ...read("list_finance_transactions","Consultar lançamentos com escopo finance"), ...write("post","save_finance_transaction","Salvar lançamento com escopos finance e write",entryInput) },
  "/search": read("search_pepu","Buscar registros autorizados","q"),
};
export const habitCreateContract = write("post","create_habit","Criar hábito",habitInput);
export const habitEditContract = write("patch","edit_habit_schedule","Alterar regra do hábito",scheduleInput,true);
