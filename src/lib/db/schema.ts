import type { GoalMeasurement } from "@/features/planning/goal-measurement";
import type { ReviewAnswers, ReviewMetrics } from "@/features/reviews/domain";
import { sql } from "drizzle-orm";
import { boolean, check, date, datetime, decimal, foreignKey, index, int, json, primaryKey, mediumtext, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

const id = () => varchar("id", { length: 36 }).primaryKey();
const userId = () => varchar("user_id", { length: 36 }).notNull();
const timestamps = () => ({
  createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()),
  updatedAt: datetime("updated_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
});

export const financePlanLines = mysqlTable("finance_plan_lines", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  externalKey: varchar("external_key", { length: 80 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(), groupName: varchar("group_name", { length: 120 }).notNull().default(""),
  kind: mysqlEnum("kind", ["income", "expense"]).notNull(), ...timestamps(),
}, t => [uniqueIndex("finance_plan_line_owner_id_uq").on(t.userId, t.id), uniqueIndex("finance_plan_line_key_uq").on(t.userId, t.externalKey)]);
export const financePlanValues = mysqlTable("finance_plan_values", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), lineId: varchar("line_id", { length: 36 }).notNull(),
  month: date("month", { mode: "string" }).notNull(), amountMinor: decimal("amount_minor", { precision: 18, scale: 0 }),
  dueOn: date("due_on", { mode: "string" }), paid: boolean("paid").notNull().default(false),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_plan_value_month_uq").on(t.userId, t.lineId, t.month),
  foreignKey({ name: "finance_plan_value_line_fk", columns: [t.userId, t.lineId], foreignColumns: [financePlanLines.userId, financePlanLines.id] }),
  check("finance_plan_value_nonnegative", sql`${t.amountMinor} IS NULL OR ${t.amountMinor} >= 0`),
  check("finance_plan_value_month_start", sql`DAYOFMONTH(${t.month}) = 1`),
  check("finance_plan_empty_value", sql`${t.amountMinor} IS NOT NULL OR (${t.dueOn} IS NULL AND ${t.paid} = false)`)]);
export const financePlanImports = mysqlTable("finance_plan_imports", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  payload: json("payload").$type<import("@/features/finance/plan/domain").ImportRow[]>().notNull(),
  source: json("source").$type<import("@/features/sheets/domain").SheetSource>(),
  status: mysqlEnum("status", ["preview", "applied"]).notNull().default("preview"),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(), ...timestamps(),
}, t => [index("finance_plan_import_owner_idx").on(t.userId, t.expiresAt)]);

// Better Auth owns the four auth tables. Tokens/sessions follow its adapter contract.
export const user = mysqlTable("users", {
  id: id(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  ...timestamps(),
});

export const session = mysqlTable("sessions", {
  id: id(),
  userId: userId().references(() => user.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  ...timestamps(),
}, (table) => [index("sessions_user_idx").on(table.userId)]);

export const account = mysqlTable("auth_accounts", {
  id: id(),
  userId: userId().references(() => user.id, { onDelete: "cascade" }),
  accountId: varchar("account_id", { length: 255 }).notNull(),
  providerId: varchar("provider_id", { length: 80 }).notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: datetime("access_token_expires_at", { mode: "date", fsp: 3 }),
  refreshTokenExpiresAt: datetime("refresh_token_expires_at", { mode: "date", fsp: 3 }),
  scope: text("scope"),
  password: text("password"),
  ...timestamps(),
}, (table) => [
  uniqueIndex("auth_provider_subject_uq").on(table.providerId, table.accountId),
  index("auth_accounts_user_idx").on(table.userId),
]);

export const verification = mysqlTable("auth_verifications", {
  id: id(),
  identifier: varchar("identifier", { length: 255 }).notNull(),
  value: text("value").notNull(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
  ...timestamps(),
}, (table) => [index("auth_verifications_identifier_idx").on(table.identifier)]);

export const preferences = mysqlTable("preferences", {
  userId: userId().primaryKey().references(() => user.id, { onDelete: "cascade" }),
  timezone: varchar("timezone", { length: 80 }).notNull().default("America/Sao_Paulo"),
  locale: varchar("locale", { length: 20 }).notNull().default("pt-BR"),
  currency: varchar("currency", { length: 3 }).notNull().default("BRL"),
  weekStartsOn: int("week_starts_on").notNull().default(1),
  theme: mysqlEnum("theme", ["system", "light", "dark"]).notNull().default("system"),
  nickname: varchar("nickname", { length: 40 }),
  mobileFavorites: json("mobile_favorites").$type<string[]>(),
  homeLayout: json("home_layout").$type<import("@/features/home/domain").HomeLayout>(),
  version: int("version").notNull().default(1),
  ...timestamps(),
}, (table) => [check("preferences_week_range", sql`${table.weekStartsOn} BETWEEN 0 AND 6`), check("preferences_version_positive", sql`${table.version} > 0`)]);

export const personalValues = mysqlTable("personal_values", {
  id: id(),
  userId: userId().references(() => user.id, { onDelete: "restrict" }),
  code: varchar("code", { length: 40 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  definition: text("definition").notNull(),
  sortOrder: int("sort_order").notNull(),
  version: int("version").notNull().default(1),
  ...timestamps(),
}, (table) => [uniqueIndex("values_user_code_uq").on(table.userId, table.code), uniqueIndex("values_owner_id_uq").on(table.userId, table.id)]);

export const areas = mysqlTable("areas", {
  id: id(),
  userId: userId().references(() => user.id, { onDelete: "restrict" }),
  code: varchar("code", { length: 40 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  sortOrder: int("sort_order").notNull(),
  version: int("version").notNull().default(1),
  archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }),
  ...timestamps(),
}, (table) => [uniqueIndex("areas_user_code_uq").on(table.userId, table.code), uniqueIndex("areas_owner_id_uq").on(table.userId, table.id)]);

export const goals = mysqlTable("goals", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  areaId: varchar("area_id", { length: 36 }).notNull(), title: varchar("title", { length: 240 }).notNull(),
  description: text("description"), horizonMonths: int("horizon_months").notNull().default(6),
  dueDate: date("due_date", { mode: "string" }),
  status: mysqlEnum("status", ["planned", "active", "paused", "completed", "canceled"]).notNull().default("planned"),
  manualProgress: int("manual_progress").notNull().default(0),
  measurementType: mysqlEnum("measurement_type", ["manual", "quantity", "money"]).notNull().default("manual"),
  baselineValue: decimal("baseline_value", {precision:18,scale:6}), targetValue: decimal("target_value", {precision:18,scale:6}), currentValue: decimal("current_value", {precision:18,scale:6}), measurementUnit: varchar("measurement_unit", {length:40}),
  archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("goals_owner_id_uq").on(t.userId, t.id),
  foreignKey({ name: "goals_area_fk", columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] }),
  check("goals_progress_range", sql`${t.manualProgress} BETWEEN 0 AND 100`),
  check("goals_horizon_positive", sql`${t.horizonMonths} > 0`),
  check("goals_measurement_valid", sql`(${t.measurementType} = 'manual' AND ${t.baselineValue} IS NULL AND ${t.targetValue} IS NULL AND ${t.currentValue} IS NULL AND ${t.measurementUnit} IS NULL) OR (${t.measurementType} <> 'manual' AND ${t.baselineValue} IS NOT NULL AND ${t.targetValue} IS NOT NULL AND ${t.currentValue} IS NOT NULL AND ${t.baselineValue} >= 0 AND ${t.targetValue} >= 0 AND ${t.currentValue} >= 0 AND ${t.baselineValue} <> ${t.targetValue} AND ${t.measurementUnit} IS NOT NULL AND CHAR_LENGTH(TRIM(${t.measurementUnit})) > 0 AND (${t.measurementType} <> 'money' OR (${t.measurementUnit} = 'BRL' AND MOD(${t.baselineValue}, 0.01) = 0 AND MOD(${t.targetValue}, 0.01) = 0 AND MOD(${t.currentValue}, 0.01) = 0)))`)]);

export const goalProgressEvents = mysqlTable("goal_progress_events", {
  id:id(),userId:userId().references(()=>user.id,{onDelete:"restrict"}),goalId:varchar("goal_id",{length:36}).notNull(),
  kind:mysqlEnum("kind",["configured","updated"]).notNull(),previousSnapshot:json("previous_snapshot").$type<GoalMeasurement>(),snapshot:json("snapshot").$type<GoalMeasurement>().notNull(),
  sourceVersion:int("source_version").notNull(),occurredAt:datetime("occurred_at",{mode:"date",fsp:3}).notNull().$defaultFn(()=>new Date()),
},t=>[uniqueIndex("goal_progress_version_uq").on(t.userId,t.goalId,t.sourceVersion),foreignKey({name:"goal_progress_goal_fk",columns:[t.userId,t.goalId],foreignColumns:[goals.userId,goals.id]}).onDelete("cascade"),check("goal_progress_version_positive",sql`${t.sourceVersion} > 0`)]);

export const projects = mysqlTable("projects", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  areaId: varchar("area_id", { length: 36 }).notNull(), title: varchar("title", { length: 240 }).notNull(),
  description: text("description"), startDate: date("start_date", { mode: "string" }), dueDate: date("due_date", { mode: "string" }),
  status: mysqlEnum("status", ["not_started", "planned", "in_progress", "paused", "completed"]).notNull().default("not_started"),
  archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("projects_owner_id_uq").on(t.userId, t.id),
  foreignKey({ name: "projects_area_fk", columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] }),
  check("project_date_order", sql`${t.startDate} IS NULL OR ${t.dueDate} IS NULL OR ${t.startDate} <= ${t.dueDate}`)]);

export const projectGoals = mysqlTable("project_goals", {
  userId: userId(), projectId: varchar("project_id", { length: 36 }).notNull(), goalId: varchar("goal_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.projectId, t.goalId] }),
  foreignKey({ name: "project_goals_project_fk", columns: [t.userId, t.projectId], foreignColumns: [projects.userId, projects.id] }),
  foreignKey({ name: "project_goals_goal_fk", columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] })]);

export const taskRecurrenceRules = mysqlTable("task_recurrence_rules", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  title: varchar("title", { length: 240 }).notNull(), description: text("description"),
  areaId: varchar("area_id", { length: 36 }), projectId: varchar("project_id", { length: 36 }),
  frequency: mysqlEnum("frequency", ["daily", "weekdays", "monthly"]).notNull(),
  interval: int("interval_count").notNull().default(1), weekdays: json("weekdays").$type<number[]>().notNull(), monthDay: int("month_day").notNull().default(1),
  startsOn: date("starts_on", { mode: "string" }).notNull(), endsOn: date("ends_on", { mode: "string" }),
  nextGenerationOn: date("next_generation_on", { mode: "string" }).notNull(),
  timezone: varchar("timezone", { length: 80 }).notNull(), weekStartsOn: int("week_starts_on").notNull().default(1),
  active: boolean("active").notNull().default(true), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("recurrence_owner_id_uq").on(t.userId, t.id),
  foreignKey({ name: "recurrence_area_fk", columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] }),
  foreignKey({ name: "recurrence_project_fk", columns: [t.userId, t.projectId], foreignColumns: [projects.userId, projects.id] }),
  check("recurrence_interval_positive", sql`${t.interval} BETWEEN 1 AND 365`),
  check("recurrence_month_day_range", sql`${t.monthDay} BETWEEN 1 AND 31`),
  check("recurrence_date_order", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.startsOn}`)]);

// Daily use: dates are civil dates in the owner's timezone, never UTC instants.
export const tasks = mysqlTable("tasks", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  title: varchar("title", { length: 240 }).notNull(), description: text("description"),
  areaId: varchar("area_id", { length: 36 }), projectId: varchar("project_id", { length: 36 }),
  recurrenceRuleId: varchar("recurrence_rule_id", { length: 36 }), occurrenceDate: date("occurrence_date", { mode: "string" }),
  status: mysqlEnum("status", ["inbox", "todo", "in_progress", "done", "canceled"]).notNull().default("inbox"),
  scheduledDate: date("scheduled_date", { mode: "string" }),
  scheduledTime: varchar("scheduled_time", { length: 5 }), durationMinutes: int("duration_minutes"),
  completedAt: datetime("completed_at", { mode: "date", fsp: 3 }),
  archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("tasks_owner_id_uq").on(t.userId, t.id), index("tasks_day_idx").on(t.userId, t.scheduledDate),
  uniqueIndex("tasks_recurrence_date_uq").on(t.userId, t.recurrenceRuleId, t.occurrenceDate),
  foreignKey({ name: "tasks_recurrence_fk", columns: [t.userId, t.recurrenceRuleId], foreignColumns: [taskRecurrenceRules.userId, taskRecurrenceRules.id] }),
  check("tasks_occurrence_pair", sql`(${t.recurrenceRuleId} IS NULL AND ${t.occurrenceDate} IS NULL) OR (${t.recurrenceRuleId} IS NOT NULL AND ${t.occurrenceDate} IS NOT NULL)`),
  check("tasks_completion", sql`(${t.status} = 'done' AND ${t.completedAt} IS NOT NULL) OR (${t.status} <> 'done' AND ${t.completedAt} IS NULL)`),
  check("tasks_clock_format", sql`${t.scheduledTime} IS NULL OR ${t.scheduledTime} REGEXP '^([01][0-9]|2[0-3]):[0-5][0-9]$'`),
  check("tasks_duration_range", sql`${t.durationMinutes} IS NULL OR ${t.durationMinutes} BETWEEN 1 AND 1440`),
  check("tasks_clock_requires_period", sql`${t.scheduledTime} IS NULL OR (${t.scheduledDate} IS NOT NULL AND ${t.durationMinutes} IS NOT NULL)`),
  check("tasks_version_positive", sql`${t.version} > 0`),
  foreignKey({ name: "tasks_area_fk", columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] }),
  foreignKey({ name: "tasks_project_fk", columns: [t.userId, t.projectId], foreignColumns: [projects.userId, projects.id] })]);

export const taskGoals = mysqlTable("task_goals", {
  userId: userId(), taskId: varchar("task_id", { length: 36 }).notNull(), goalId: varchar("goal_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.taskId, t.goalId] }),
  foreignKey({ name: "task_goals_task_fk", columns: [t.userId, t.taskId], foreignColumns: [tasks.userId, tasks.id] }),
  foreignKey({ name: "task_goals_goal_fk", columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] })]);

export const taskEvents = mysqlTable("task_events", {
  id: id(), userId: userId(), taskId: varchar("task_id", { length: 36 }).notNull(),
  kind: varchar("kind", { length: 30 }).notNull(),
  details: json("details").$type<{ status: string; scheduledDate: string | null; scheduledTime?: string | null; durationMinutes?: number | null }>().notNull(),
  recordedAt: datetime("recorded_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()),
}, t => [foreignKey({ columns: [t.userId, t.taskId], foreignColumns: [tasks.userId, tasks.id] }), index("task_events_owner_idx").on(t.userId, t.taskId)]);

export const dailyPlans = mysqlTable("daily_plans", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  date: date("date", { mode: "string" }).notNull(), timezone: varchar("timezone", { length: 80 }).notNull(),
  notes: text("notes"), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("daily_owner_date_uq").on(t.userId, t.date), uniqueIndex("daily_owner_id_uq").on(t.userId, t.id)]);

export const dailyPriorities = mysqlTable("daily_priorities", {
  userId: userId(), planId: varchar("plan_id", { length: 36 }).notNull(),
  taskId: varchar("task_id", { length: 36 }).notNull(), slot: int("slot").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.planId, t.slot] }),
  uniqueIndex("daily_task_uq").on(t.userId, t.planId, t.taskId),
  foreignKey({ columns: [t.userId, t.planId], foreignColumns: [dailyPlans.userId, dailyPlans.id] }),
  foreignKey({ columns: [t.userId, t.taskId], foreignColumns: [tasks.userId, tasks.id] }),
  check("daily_slot_range", sql`${t.slot} BETWEEN 0 AND 3`)]);

export const habits = mysqlTable("habits", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  areaId: varchar("area_id", { length: 36 }).notNull(), name: varchar("name", { length: 240 }).notNull(),
  startedOn: date("started_on", { mode: "string" }).notNull(),
  archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("habits_owner_id_uq").on(t.userId, t.id),
  foreignKey({ columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] })]);

export const habitGoals = mysqlTable("habit_goals", {
  userId: userId(), habitId: varchar("habit_id", { length: 36 }).notNull(), goalId: varchar("goal_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.habitId, t.goalId] }),
  foreignKey({ name: "habit_goals_habit_fk", columns: [t.userId, t.habitId], foreignColumns: [habits.userId, habits.id] }),
  foreignKey({ name: "habit_goals_goal_fk", columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] })]);

export const habitSchedules = mysqlTable("habit_schedules", {
  id: id(), userId: userId(), habitId: varchar("habit_id", { length: 36 }).notNull(),
  effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
  effectiveUntil: date("effective_until", { mode: "string" }),
  recordingMode: mysqlEnum("recording_mode", ["check", "count"]),
  frequency: mysqlEnum("frequency", ["daily", "weekdays", "weekly", "monthly"]).notNull(),
  weekStartsOn: int("week_starts_on").notNull().default(1),
  weekdays: json("weekdays").$type<number[]>().notNull(),
  timezone: varchar("timezone", { length: 80 }).notNull(),
  target: decimal("target", { precision: 18, scale: 6 }).notNull(),
  unit: varchar("unit", { length: 40 }).notNull(),
  ...timestamps(),
}, t => [uniqueIndex("schedule_owner_habit_id_uq").on(t.userId, t.habitId, t.id),
  uniqueIndex("schedule_start_uq").on(t.userId, t.habitId, t.effectiveFrom),
  foreignKey({ name: "schedules_habit_fk", columns: [t.userId, t.habitId], foreignColumns: [habits.userId, habits.id] }),
  check("habit_schedule_week_start_range", sql`${t.weekStartsOn} BETWEEN 0 AND 6`),
  check("habit_target_positive", sql`${t.target} > 0`),
  check("schedule_date_order", sql`${t.effectiveUntil} IS NULL OR ${t.effectiveUntil} >= ${t.effectiveFrom}`)]);

export const habitPauses = mysqlTable("habit_pauses", {
  id: id(), userId: userId(), habitId: varchar("habit_id", { length: 36 }).notNull(),
  startsOn: date("starts_on", { mode: "string" }).notNull(), endsOn: date("ends_on", { mode: "string" }),
  reason: varchar("reason", { length: 500 }), ...timestamps(),
}, t => [index("habit_pauses_owner_idx").on(t.userId, t.habitId),
  foreignKey({ name: "habit_pauses_habit_fk", columns: [t.userId, t.habitId], foreignColumns: [habits.userId, habits.id] }),
  check("habit_pause_date_order", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.startsOn}`)]);

export const habitLogs = mysqlTable("habit_logs", {
  id: id(), userId: userId(), habitId: varchar("habit_id", { length: 36 }).notNull(),
  scheduleId: varchar("schedule_id", { length: 36 }).notNull(),
  date: date("date", { mode: "string" }).notNull(), quantity: decimal("quantity", { precision: 18, scale: 6 }).notNull(),
  state: mysqlEnum("state", ["partial", "completed", "skipped"]).notNull(),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("habit_log_day_uq").on(t.userId, t.habitId, t.date),
  foreignKey({ name: "habit_logs_schedule_fk", columns: [t.userId, t.habitId, t.scheduleId], foreignColumns: [habitSchedules.userId, habitSchedules.habitId, habitSchedules.id] }),
  check("habit_quantity_nonnegative", sql`${t.quantity} >= 0`)]);

export const weeklyPlans = mysqlTable("weekly_plans", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  startsOn: date("starts_on", { mode: "string" }).notNull(), endsOn: date("ends_on", { mode: "string" }).notNull(),
  weekStartsOn: int("week_starts_on").notNull(), notes: text("notes"),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("weekly_owner_start_uq").on(t.userId, t.startsOn), uniqueIndex("weekly_owner_id_uq").on(t.userId, t.id),
  check("weekly_seven_days", sql`DATEDIFF(${t.endsOn}, ${t.startsOn}) = 6`),
  check("weekly_start_range", sql`${t.weekStartsOn} BETWEEN 0 AND 6`)]);

export const weeklyPriorities = mysqlTable("weekly_priorities", {
  userId: userId(), planId: varchar("plan_id", { length: 36 }).notNull(), taskId: varchar("task_id", { length: 36 }).notNull(), slot: int("slot").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.planId, t.slot] }), uniqueIndex("weekly_task_uq").on(t.userId, t.planId, t.taskId),
  foreignKey({ name: "weekly_priorities_plan_fk", columns: [t.userId, t.planId], foreignColumns: [weeklyPlans.userId, weeklyPlans.id] }),
  foreignKey({ name: "weekly_priorities_task_fk", columns: [t.userId, t.taskId], foreignColumns: [tasks.userId, tasks.id] }),
  check("weekly_slot_range", sql`${t.slot} BETWEEN 1 AND 3`)]);

export const reviews = mysqlTable("reviews", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  type: mysqlEnum("type", ["daily", "weekly", "monthly", "quarterly", "annual"]).notNull(),
  startsOn: date("starts_on", { mode: "string" }).notNull(), endsOn: date("ends_on", { mode: "string" }).notNull(),
  weeklyPlanId: varchar("weekly_plan_id", { length: 36 }), timezone: varchar("timezone", { length: 80 }).notNull(),
  templateVersion: int("template_version").notNull().default(1), answers: json("answers").$type<ReviewAnswers>().notNull(),
  metricsSnapshot: json("metrics_snapshot").$type<ReviewMetrics>(), state: mysqlEnum("state", ["draft", "completed"]).notNull().default("draft"),
  completedAt: datetime("completed_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("reviews_owner_id_uq").on(t.userId, t.id), uniqueIndex("reviews_period_uq").on(t.userId, t.type, t.startsOn),
  foreignKey({ name: "reviews_weekly_plan_fk", columns: [t.userId, t.weeklyPlanId], foreignColumns: [weeklyPlans.userId, weeklyPlans.id] }),
  check("reviews_date_order", sql`${t.endsOn} >= ${t.startsOn}`),
  check("reviews_week_length", sql`${t.type} <> 'weekly' OR DATEDIFF(${t.endsOn}, ${t.startsOn}) = 6`),
  check("reviews_completed_state", sql`(${t.state} = 'completed' AND ${t.completedAt} IS NOT NULL AND ${t.metricsSnapshot} IS NOT NULL) OR (${t.state} = 'draft' AND ${t.completedAt} IS NULL)`),
  check("reviews_positive_versions", sql`${t.version} > 0 AND ${t.templateVersion} > 0`)]);

export const reviewEvents = mysqlTable("review_events", {
  id: id(), userId: userId(), reviewId: varchar("review_id", { length: 36 }).notNull(),
  kind: mysqlEnum("kind", ["completed", "reopened"]).notNull(), reviewVersion: int("review_version").notNull(),
  templateVersion: int("template_version").notNull(), answers: json("answers").$type<ReviewAnswers>(), metricsSnapshot: json("metrics_snapshot").$type<ReviewMetrics>(),
  occurredAt: datetime("occurred_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()),
}, t => [uniqueIndex("review_events_version_uq").on(t.userId, t.reviewId, t.reviewVersion),
  foreignKey({ name: "review_events_review_fk", columns: [t.userId, t.reviewId], foreignColumns: [reviews.userId, reviews.id] }),
  check("review_events_completed_snapshot", sql`${t.kind} <> 'completed' OR (${t.answers} IS NOT NULL AND ${t.metricsSnapshot} IS NOT NULL)`)]);

// Separate Calendar grant: login permissions and credentials remain independent.
export const googleConnections = mysqlTable("google_connections", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  subject: varchar("subject", { length: 255 }),
  state: mysqlEnum("state", ["active", "needs_reauth", "disconnected"]).notNull().default("disconnected"),
  generation: int("generation").notNull().default(0), version: int("version").notNull().default(0),
  scopes: json("scopes").$type<string[]>().notNull(),
  accessToken: text("access_token"), refreshToken: text("refresh_token"),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }),
  refreshExpiresAt: datetime("refresh_expires_at", { mode: "date", fsp: 3 }),
  lease: varchar("lease", { length: 36 }), leaseUntil: datetime("lease_until", { mode: "date", fsp: 3 }),
  ...timestamps(),
}, t => [uniqueIndex("google_connection_owner_uq").on(t.userId)]);

export const googleOAuthStates = mysqlTable("google_oauth_states", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  stateHash: varchar("state_hash", { length: 64 }).notNull(),
  sessionHash: varchar("session_hash", { length: 64 }).notNull(), payload: text("payload").notNull(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
}, t => [uniqueIndex("google_oauth_state_uq").on(t.stateHash), index("google_oauth_owner_idx").on(t.userId)]);

export const googleCalendarSelections = mysqlTable("google_calendar_selections", {
  connectionId: varchar("connection_id", { length: 36 }).notNull(),
  calendarKey: varchar("calendar_key", { length: 64 }).notNull(),
  calendarId: varchar("calendar_id", { length: 1024 }).notNull(),
  title: varchar("title", { length: 240 }).notNull(), color: varchar("color", { length: 7 }),
}, t => [primaryKey({ columns: [t.connectionId, t.calendarKey] }), foreignKey({ name: "calendar_selection_connection_fk", columns: [t.connectionId], foreignColumns: [googleConnections.id] }).onDelete("cascade")]);

export const icloudConnections = mysqlTable("icloud_connections", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 255 }),
  state: mysqlEnum("state", ["active", "needs_reauth", "disconnected"]).notNull().default("disconnected"),
  generation: int("generation").notNull().default(0), version: int("version").notNull().default(0),
  credentials: text("credentials"), attemptedAt: datetime("attempted_at", { mode: "date", fsp: 3 }), ...timestamps(),
}, t => [uniqueIndex("icloud_connection_owner_uq").on(t.userId)]);
export const icloudCalendarSelections = mysqlTable("icloud_calendar_selections", {
  connectionId: varchar("connection_id", { length: 36 }).notNull(), calendarKey: varchar("calendar_key", { length: 64 }).notNull(),
  calendarId: varchar("calendar_id", { length: 1024 }).notNull(), title: varchar("title", { length: 240 }).notNull(), color: varchar("color", { length: 7 }),
}, t => [primaryKey({ columns: [t.connectionId, t.calendarKey] }), foreignKey({ name: "icloud_selection_connection_fk", columns: [t.connectionId], foreignColumns: [icloudConnections.id] }).onDelete("cascade")]);

// Monetary amounts are exact integer cents, serialized as strings by the driver.
export const financeAccounts = mysqlTable("finance_accounts", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), name: varchar("name", { length: 120 }).notNull(),
  kind: mysqlEnum("kind", ["checking", "cash", "savings", "investment"]).notNull(), currency: varchar("currency", { length: 3 }).notNull().default("BRL"),
  openingBalanceMinor: decimal("opening_balance_minor", { precision: 18, scale: 0 }).notNull(), openingDate: date("opening_date", { mode: "string" }).notNull(),
  isReserve: boolean("is_reserve").notNull().default(false), archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_accounts_owner_id_uq").on(t.userId, t.id), check("finance_accounts_brl", sql`${t.currency} = 'BRL'`)]);
export const financeCategories = mysqlTable("finance_categories", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), name: varchar("name", { length: 120 }).notNull(),
  kind: mysqlEnum("kind", ["income", "expense"]).notNull(), archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_categories_owner_id_uq").on(t.userId, t.id), uniqueIndex("finance_categories_name_uq").on(t.userId, t.kind, t.name)]);
export const financeTransfers = mysqlTable("finance_transfers", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), fromAccountId: varchar("from_account_id", { length: 36 }).notNull(), toAccountId: varchar("to_account_id", { length: 36 }).notNull(),
  description: varchar("description", { length: 240 }).notNull(), amountMinor: decimal("amount_minor", { precision: 18, scale: 0 }).notNull(), occurredOn: date("occurred_on", { mode: "string" }).notNull(),
  status: mysqlEnum("status", ["settled", "void"]).notNull().default("settled"), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_transfers_owner_id_uq").on(t.userId, t.id),
  foreignKey({ name: "finance_transfer_from_fk", columns: [t.userId, t.fromAccountId], foreignColumns: [financeAccounts.userId, financeAccounts.id] }),
  foreignKey({ name: "finance_transfer_to_fk", columns: [t.userId, t.toAccountId], foreignColumns: [financeAccounts.userId, financeAccounts.id] }),
  check("finance_transfer_accounts", sql`${t.fromAccountId} <> ${t.toAccountId}`), check("finance_transfer_amount", sql`${t.amountMinor} > 0`)]);
export const financeTransactions = mysqlTable("finance_transactions", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), accountId: varchar("account_id", { length: 36 }).notNull(), categoryId: varchar("category_id", { length: 36 }), transferId: varchar("transfer_id", { length: 36 }),
  recurrenceRuleId: varchar("recurrence_rule_id", { length: 36 }), recurrenceDate: date("recurrence_date", { mode: "string" }),
  description: varchar("description", { length: 240 }).notNull(), amountMinor: decimal("amount_minor", { precision: 18, scale: 0 }).notNull(), currency: varchar("currency", { length: 3 }).notNull().default("BRL"),
  kind: mysqlEnum("kind", ["income", "expense", "transfer_in", "transfer_out"]).notNull(), status: mysqlEnum("status", ["planned", "settled", "void"]).notNull(),
  occurredOn: date("occurred_on", { mode: "string" }).notNull(), settledOn: date("settled_on", { mode: "string" }), notes: text("notes"), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_transactions_owner_id_uq").on(t.userId, t.id), index("finance_transactions_period_idx").on(t.userId, t.settledOn),
  uniqueIndex("finance_recurrence_occurrence_uq").on(t.userId, t.recurrenceRuleId, t.recurrenceDate),
  foreignKey({ name: "finance_transaction_recurrence_fk", columns: [t.userId, t.recurrenceRuleId], foreignColumns: [financeRecurrenceRules.userId, financeRecurrenceRules.id] }),
  check("finance_transaction_recurrence_pair", sql`(${t.recurrenceRuleId} IS NULL AND ${t.recurrenceDate} IS NULL) OR (${t.recurrenceRuleId} IS NOT NULL AND ${t.recurrenceDate} IS NOT NULL AND ${t.transferId} IS NULL)`),
  uniqueIndex("finance_transfer_leg_uq").on(t.userId, t.transferId, t.kind),
  foreignKey({ name: "finance_transaction_account_fk", columns: [t.userId, t.accountId], foreignColumns: [financeAccounts.userId, financeAccounts.id] }),
  foreignKey({ name: "finance_transaction_category_fk", columns: [t.userId, t.categoryId], foreignColumns: [financeCategories.userId, financeCategories.id] }),
  foreignKey({ name: "finance_transaction_transfer_fk", columns: [t.userId, t.transferId], foreignColumns: [financeTransfers.userId, financeTransfers.id] }),
  check("finance_transaction_positive", sql`${t.amountMinor} > 0`), check("finance_transaction_brl", sql`${t.currency} = 'BRL'`),
  check("finance_transaction_settlement", sql`(${t.status} <> 'settled' OR ${t.settledOn} IS NOT NULL) AND (${t.status} <> 'planned' OR ${t.settledOn} IS NULL)`),
  check("finance_transaction_shape", sql`((${t.kind} IN ('income','expense')) AND ${t.transferId} IS NULL AND ${t.categoryId} IS NOT NULL) OR ((${t.kind} IN ('transfer_in','transfer_out')) AND ${t.transferId} IS NOT NULL AND ${t.categoryId} IS NULL AND ${t.status} <> 'planned')`)]);
export const financeEvents = mysqlTable("finance_events", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), transactionId: varchar("transaction_id", { length: 36 }).notNull(),
  transactionVersion: int("transaction_version").notNull(), kind: mysqlEnum("kind", ["created", "updated", "void"]).notNull(),
  snapshot: json("snapshot").$type<{ kind: "income" | "expense" | "transfer_in" | "transfer_out"; transferId: string | null; amountMinor: string; accountId: string; categoryId: string | null; description: string; status: string; occurredOn: string; settledOn: string | null; notes: string | null }>().notNull(),
  occurredAt: datetime("occurred_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()),
}, t => [uniqueIndex("finance_events_version_uq").on(t.userId, t.transactionId, t.transactionVersion),
  foreignKey({ name: "finance_event_transaction_fk", columns: [t.userId, t.transactionId], foreignColumns: [financeTransactions.userId, financeTransactions.id] })]);

export const financeBudgets = mysqlTable("finance_budgets", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), month: date("month", { mode: "string" }).notNull(),
  categoryId: varchar("category_id", { length: 36 }).notNull(), amountMinor: decimal("amount_minor", { precision: 18, scale: 0 }).notNull(), active: boolean("active").notNull().default(true),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_budget_category_month_uq").on(t.userId, t.month, t.categoryId),
  foreignKey({ name: "finance_budget_category_fk", columns: [t.userId, t.categoryId], foreignColumns: [financeCategories.userId, financeCategories.id] }),
  check("finance_budget_nonnegative", sql`${t.amountMinor} >= 0`), check("finance_budget_month_start", sql`DAYOFMONTH(${t.month}) = 1`)]);

export const financeRecurrenceRules = mysqlTable("finance_recurrence_rules", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), accountId: varchar("account_id", { length: 36 }).notNull(), categoryId: varchar("category_id", { length: 36 }).notNull(),
  description: varchar("description", { length: 240 }).notNull(), notes: text("notes"), amountMinor: decimal("amount_minor", { precision: 18, scale: 0 }).notNull(), kind: mysqlEnum("kind", ["income", "expense"]).notNull(),
  frequency: mysqlEnum("frequency", ["daily", "weekdays", "monthly"]).notNull(), interval: int("interval").notNull().default(1), weekdays: json("weekdays").$type<number[]>().notNull(), monthDay: int("month_day").notNull(), weekStartsOn: int("week_starts_on").notNull(),
  startsOn: date("starts_on", { mode: "string" }).notNull(), endsOn: date("ends_on", { mode: "string" }), nextGenerationOn: date("next_generation_on", { mode: "string" }).notNull(),
  active: boolean("active").notNull().default(true), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("finance_recurrence_owner_id_uq").on(t.userId, t.id),
  foreignKey({ name: "finance_recurrence_account_fk", columns: [t.userId, t.accountId], foreignColumns: [financeAccounts.userId, financeAccounts.id] }),
  foreignKey({ name: "finance_recurrence_category_fk", columns: [t.userId, t.categoryId], foreignColumns: [financeCategories.userId, financeCategories.id] }),
  check("finance_recurrence_amount", sql`${t.amountMinor} > 0`), check("finance_recurrence_interval", sql`${t.interval} BETWEEN 1 AND 365`),
  check("finance_recurrence_month_day", sql`${t.monthDay} BETWEEN 1 AND 31`), check("finance_recurrence_week_start", sql`${t.weekStartsOn} BETWEEN 0 AND 6`)]);

// File-scoped grants are independent from Calendar and basic sign-in.
export const googleSheetsConnections = mysqlTable("google_sheets_connections", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  subject: varchar("subject", { length: 255 }),
  state: mysqlEnum("state", ["active", "needs_reauth", "disconnected"]).notNull().default("disconnected"),
  generation: int("generation").notNull().default(0), version: int("version").notNull().default(0),
  scopes: json("scopes").$type<string[]>().notNull(),
  accessToken: text("access_token"), refreshToken: text("refresh_token"),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }),
  refreshExpiresAt: datetime("refresh_expires_at", { mode: "date", fsp: 3 }),
  lease: varchar("lease", { length: 36 }), leaseUntil: datetime("lease_until", { mode: "date", fsp: 3 }),
  ...timestamps(),
}, t => [uniqueIndex("sheets_connection_owner_uq").on(t.userId)]);

export const googleSheetsOAuthStates = mysqlTable("google_sheets_oauth_states", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  stateHash: varchar("state_hash", { length: 64 }).notNull(),
  sessionHash: varchar("session_hash", { length: 64 }).notNull(), payload: text("payload").notNull(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
}, t => [uniqueIndex("sheets_oauth_state_uq").on(t.stateHash), index("sheets_oauth_owner_idx").on(t.userId)]);


export const googleSheetBindings = mysqlTable("google_sheet_bindings", {
  userId: userId().primaryKey().references(() => user.id, { onDelete: "cascade" }),
  spreadsheetId: varchar("spreadsheet_id", { length: 160 }).notNull(), title: varchar("title", { length: 240 }).notNull(),
  sheetId: int("sheet_id"), sheetTitle: varchar("sheet_title", { length: 240 }),
  exportIntent: json("export_intent").$type<import("@/features/sheets/domain").ExportIntent>(), ...timestamps(),
});

export const journalEntries = mysqlTable("journal_entries", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  date: date("date", { mode: "string" }).notNull(), title: varchar("title", { length: 240 }).notNull().default(""),
  body: mediumtext("body").notNull(),
  kind: mysqlEnum("kind", ["journal", "note", "reflection", "learning", "gratitude", "observation"]).notNull().default("journal"),
  areaId: varchar("area_id", { length: 36 }), archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("journal_owner_id_uq").on(t.userId, t.id), index("journal_owner_date_idx").on(t.userId, t.date),
  foreignKey({ name: "journal_area_fk", columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] }), check("journal_version_positive", sql`${t.version} > 0`)]);
export const journalGoals = mysqlTable("journal_goals", {
  userId: userId(), entryId: varchar("entry_id", { length: 36 }).notNull(), goalId: varchar("goal_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.entryId, t.goalId] }),
  foreignKey({ name: "journal_goal_entry_fk", columns: [t.userId, t.entryId], foreignColumns: [journalEntries.userId, journalEntries.id] }).onDelete("cascade"),
  foreignKey({ name: "journal_goal_target_fk", columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] })]);
export const journalProjects = mysqlTable("journal_projects", {
  userId: userId(), entryId: varchar("entry_id", { length: 36 }).notNull(), projectId: varchar("project_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.entryId, t.projectId] }),
  foreignKey({ name: "journal_project_entry_fk", columns: [t.userId, t.entryId], foreignColumns: [journalEntries.userId, journalEntries.id] }).onDelete("cascade"),
  foreignKey({ name: "journal_project_target_fk", columns: [t.userId, t.projectId], foreignColumns: [projects.userId, projects.id] })]);
export const journalReviews = mysqlTable("journal_reviews", {
  userId: userId(), entryId: varchar("entry_id", { length: 36 }).notNull(), reviewId: varchar("review_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.entryId, t.reviewId] }),
  foreignKey({ name: "journal_review_entry_fk", columns: [t.userId, t.entryId], foreignColumns: [journalEntries.userId, journalEntries.id] }).onDelete("cascade"),
  foreignKey({ name: "journal_review_target_fk", columns: [t.userId, t.reviewId], foreignColumns: [reviews.userId, reviews.id] })]);

export const skills = mysqlTable("skills", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), areaId: varchar("area_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 240 }).notNull(), objective: mediumtext("objective").notNull(), currentLevel: varchar("current_level", { length: 240 }).notNull(), desiredLevel: varchar("desired_level", { length: 240 }).notNull(), studyPlan: mediumtext("study_plan").notNull(),
  manualProgress: int("manual_progress").notNull().default(0), archivedAt: datetime("archived_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("skills_owner_id_uq").on(t.userId, t.id), foreignKey({ name: "skills_area_fk", columns: [t.userId, t.areaId], foreignColumns: [areas.userId, areas.id] }), check("skill_progress_range", sql`${t.manualProgress} BETWEEN 0 AND 100`), check("skill_version_positive", sql`${t.version} > 0`)]);
export const studySessions = mysqlTable("study_sessions", {
  id: id(), userId: userId(), skillId: varchar("skill_id", { length: 36 }).notNull(), date: date("date", { mode: "string" }).notNull(), durationMinutes: int("duration_minutes").notNull(), notes: mediumtext("notes").notNull(), learning: mediumtext("learning").notNull(), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("study_owner_id_uq").on(t.userId, t.id), index("study_owner_skill_date_idx").on(t.userId, t.skillId, t.date), foreignKey({ name: "study_skill_fk", columns: [t.userId, t.skillId], foreignColumns: [skills.userId, skills.id] }).onDelete("cascade"), check("study_duration_range", sql`${t.durationMinutes} BETWEEN 1 AND 1440`), check("study_version_positive", sql`${t.version} > 0`)]);
export const skillResources = mysqlTable("skill_resources", {
  id: id(), userId: userId(), skillId: varchar("skill_id", { length: 36 }).notNull(), label: varchar("label", { length: 240 }).notNull(), url: varchar("url", { length: 2048 }).notNull(), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("skill_resource_owner_id_uq").on(t.userId, t.id), foreignKey({ name: "resource_skill_fk", columns: [t.userId, t.skillId], foreignColumns: [skills.userId, skills.id] }).onDelete("cascade")]);
export const skillGoals = mysqlTable("skill_goals", {
  userId: userId(), skillId: varchar("skill_id", { length: 36 }).notNull(), goalId: varchar("goal_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.skillId, t.goalId] }), foreignKey({ name: "skill_goal_skill_fk", columns: [t.userId, t.skillId], foreignColumns: [skills.userId, skills.id] }).onDelete("cascade"), foreignKey({ name: "skill_goal_target_fk", columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] })]);
export const skillHabits = mysqlTable("skill_habits", {
  userId: userId(), skillId: varchar("skill_id", { length: 36 }).notNull(), habitId: varchar("habit_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.skillId, t.habitId] }), foreignKey({ name: "skill_habit_skill_fk", columns: [t.userId, t.skillId], foreignColumns: [skills.userId, skills.id] }).onDelete("cascade"), foreignKey({ name: "skill_habit_target_fk", columns: [t.userId, t.habitId], foreignColumns: [habits.userId, habits.id] })]);
export const skillProjects = mysqlTable("skill_projects", {
  userId: userId(), skillId: varchar("skill_id", { length: 36 }).notNull(), projectId: varchar("project_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.skillId, t.projectId] }), foreignKey({ name: "skill_project_skill_fk", columns: [t.userId, t.skillId], foreignColumns: [skills.userId, skills.id] }).onDelete("cascade"), foreignKey({ name: "skill_project_target_fk", columns: [t.userId, t.projectId], foreignColumns: [projects.userId, projects.id] })]);

export const driveGroups = mysqlTable("drive_groups", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), name: varchar("name", { length: 120 }).notNull(),
  sortOrder: int("sort_order").notNull().default(0), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("drive_group_owner_id_uq").on(t.userId, t.id)]);
export const driveShortcuts = mysqlTable("drive_shortcuts", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), fileId: varchar("file_id", { length: 200 }).notNull(),
  resourceKey: varchar("resource_key", { length: 200 }), originalName: varchar("original_name", { length: 240 }).notNull(),
  mimeType: varchar("mime_type", { length: 240 }).notNull(), label: varchar("label", { length: 240 }).notNull(),
  groupId: varchar("group_id", { length: 36 }), icon: varchar("icon", { length: 30 }).notNull().default("file"),
  color: varchar("color", { length: 30 }).notNull().default("blue"), favorite: boolean("favorite").notNull().default(false),
  showOnHome: boolean("show_on_home").notNull().default(false), sortOrder: int("sort_order").notNull().default(0),
  lastOpenedAt: datetime("last_opened_at", { mode: "date", fsp: 3 }), modifiedTime: datetime("modified_time", { mode: "date", fsp: 3 }),
  verifiedAt: datetime("verified_at", { mode: "date", fsp: 3 }).notNull(), lastSyncAttemptAt: datetime("last_sync_attempt_at", { mode: "date", fsp: 3 }), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("drive_shortcut_owner_id_uq").on(t.userId, t.id), uniqueIndex("drive_shortcut_owner_file_uq").on(t.userId, t.fileId),
  foreignKey({ name: "drive_shortcut_group_fk", columns: [t.userId, t.groupId], foreignColumns: [driveGroups.userId, driveGroups.id] })]);
export const driveProjects = mysqlTable("drive_projects", {
  userId: userId(), shortcutId: varchar("shortcut_id", { length: 36 }).notNull(), projectId: varchar("project_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.shortcutId, t.projectId] }),
  foreignKey({ name: "drive_project_shortcut_fk", columns: [t.userId, t.shortcutId], foreignColumns: [driveShortcuts.userId, driveShortcuts.id] }).onDelete("cascade"),
  foreignKey({ name: "drive_project_target_fk", columns: [t.userId, t.projectId], foreignColumns: [projects.userId, projects.id] })]);
export const driveSkills = mysqlTable("drive_skills", {
  userId: userId(), shortcutId: varchar("shortcut_id", { length: 36 }).notNull(), skillId: varchar("skill_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.shortcutId, t.skillId] }),
  foreignKey({ name: "drive_skill_shortcut_fk", columns: [t.userId, t.shortcutId], foreignColumns: [driveShortcuts.userId, driveShortcuts.id] }).onDelete("cascade"),
  foreignKey({ name: "drive_skill_target_fk", columns: [t.userId, t.skillId], foreignColumns: [skills.userId, skills.id] })]);

// Identity adds meaning to existing goals/habits; executions remain shared.
export const identityTraits = mysqlTable("identity_traits", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  name: varchar("name", { length: 100 }).notNull(), practice: text("practice").notNull(), valueId: varchar("value_id", { length: 36 }),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("identity_owner_id_uq").on(t.userId, t.id), foreignKey({ name: "identity_value_fk", columns: [t.userId, t.valueId], foreignColumns: [personalValues.userId, personalValues.id] }), check("identity_version_positive", sql`${t.version} > 0`)]);
export const identityGoals = mysqlTable("identity_goals", {
  userId: userId(), traitId: varchar("trait_id", { length: 36 }).notNull(), goalId: varchar("goal_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.traitId, t.goalId] }), foreignKey({ name: "identity_goals_trait_fk", columns: [t.userId, t.traitId], foreignColumns: [identityTraits.userId, identityTraits.id] }).onDelete("cascade"), foreignKey({ name: "identity_goals_goal_fk", columns: [t.userId, t.goalId], foreignColumns: [goals.userId, goals.id] }).onDelete("cascade")]);
export const identityHabits = mysqlTable("identity_habits", {
  userId: userId(), traitId: varchar("trait_id", { length: 36 }).notNull(), habitId: varchar("habit_id", { length: 36 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.traitId, t.habitId] }), foreignKey({ name: "identity_habits_trait_fk", columns: [t.userId, t.traitId], foreignColumns: [identityTraits.userId, identityTraits.id] }).onDelete("cascade"), foreignKey({ name: "identity_habits_habit_fk", columns: [t.userId, t.habitId], foreignColumns: [habits.userId, habits.id] }).onDelete("cascade")]);
export const dayFlowTemplates = mysqlTable("day_flow_templates", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), name: varchar("name", { length: 100 }).notNull().default("Meu roteiro"),
  blocks: json("blocks").$type<import("@/features/day-flow/domain").FlowBlock[]>().notNull(), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("day_template_owner_uq").on(t.userId), check("day_template_version_positive", sql`${t.version} > 0`)]);
export const dayFlows = mysqlTable("day_flows", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }), date: date("date", { mode: "string" }).notNull(),
  blocks: json("blocks").$type<import("@/features/day-flow/domain").FlowBlock[]>().notNull(), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("day_flow_owner_date_uq").on(t.userId, t.date), check("day_flow_version_positive", sql`${t.version} > 0`)]);

export const guidePreferences = mysqlTable("guide_preferences", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  enabled: boolean("enabled").notNull().default(true),
  dayTime: varchar("day_time", { length: 5 }).notNull().default("07:00"),
  closingTime: varchar("closing_time", { length: 5 }).notNull().default("20:00"),
  weekDay: int("week_day").notNull().default(0), weekTime: varchar("week_time", { length: 5 }).notNull().default("18:00"),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("guide_preferences_owner_uq").on(t.userId), check("guide_preference_version_positive", sql`${t.version} > 0`), check("guide_week_day_valid", sql`${t.weekDay} BETWEEN 0 AND 6`)]);
export const guideSteps = mysqlTable("guide_steps", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "restrict" }),
  kind: mysqlEnum("kind", ["day", "week", "close"]).notNull(), startsOn: date("starts_on", { mode: "string" }).notNull(),
  state: mysqlEnum("state", ["pending", "confirmed", "skipped", "snoozed"]).notNull(),
  snoozedUntil: datetime("snoozed_until", { mode: "date", fsp: 3 }),
  planId: varchar("plan_id", { length: 36 }), rest: boolean("rest").notNull().default(false),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("guide_step_period_uq").on(t.userId, t.kind, t.startsOn), check("guide_step_version_positive", sql`${t.version} > 0`)]);

// Narrow, revocable browser grants. Provider credentials never reach extensions.
export const extensionAuthorizations = mysqlTable("extension_authorizations", {
  manageShortcuts: boolean("manage_shortcuts").notNull().default(false),
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  codeHash: varchar("code_hash", { length: 64 }).notNull(), challenge: varchar("challenge", { length: 43 }).notNull(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(), ...timestamps(),
}, t => [uniqueIndex("extension_authorization_code_uq").on(t.codeHash), index("extension_authorization_owner_idx").on(t.userId)]);
export const extensionSessions = mysqlTable("extension_sessions", {
  manageShortcuts: boolean("manage_shortcuts").notNull().default(false),
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
  lastSeenAt: datetime("last_seen_at", { mode: "date", fsp: 3 }).notNull(), ...timestamps(),
}, t => [uniqueIndex("extension_session_token_uq").on(t.tokenHash), index("extension_session_owner_idx").on(t.userId)]);

export const browserShortcutFolders = mysqlTable("browser_shortcut_folders", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(), version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("browser_folder_owner_id_uq").on(t.userId, t.id), check("browser_folder_version_positive", sql`${t.version} > 0`)]);
export const browserShortcuts = mysqlTable("browser_shortcuts", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  folderId: varchar("folder_id", { length: 36 }), title: varchar("title", { length: 120 }).notNull(),
  url: varchar("url", { length: 2048 }).notNull(), version: int("version").notNull().default(1), ...timestamps(),
}, t => [index("browser_shortcut_owner_idx").on(t.userId),
  foreignKey({ name: "browser_shortcut_owned_folder_fk", columns: [t.userId, t.folderId], foreignColumns: [browserShortcutFolders.userId, browserShortcutFolders.id] }),
  check("browser_shortcut_version_positive", sql`${t.version} > 0`)]);

export const agentTokens = mysqlTable("agent_tokens", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(), tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  hint: varchar("hint", { length: 4 }).notNull(), canWrite: boolean("can_write").notNull().default(false),
  canReadJournal: boolean("can_read_journal").notNull().default(false), canFinance: boolean("can_finance").notNull().default(false),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(), revokedAt: datetime("revoked_at", { mode: "date", fsp: 3 }),
  lastUsedAt: datetime("last_used_at", { mode: "date", fsp: 3 }),
  rateWindow: int("rate_window").notNull().default(0), readCount: int("read_count").notNull().default(0), writeCount: int("write_count").notNull().default(0), ...timestamps(),
}, t => [uniqueIndex("agent_token_hash_uq").on(t.tokenHash), uniqueIndex("agent_token_owner_id_uq").on(t.userId, t.id)]);
export const agentRequests = mysqlTable("agent_requests", {
  id: id(), userId: userId(), tokenId: varchar("token_id", { length: 36 }).notNull(),
  keyHash: varchar("key_hash", { length: 64 }).notNull(), requestHash: varchar("request_hash", { length: 64 }).notNull(),
  resourceId: varchar("resource_id", { length: 36 }).notNull(), status: int("status").notNull(),
  expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(), ...timestamps(),
}, t => [uniqueIndex("agent_request_key_uq").on(t.tokenId, t.keyHash), index("agent_request_expiry_idx").on(t.expiresAt),
  foreignKey({ name: "agent_request_token_fk", columns: [t.userId, t.tokenId], foreignColumns: [agentTokens.userId, agentTokens.id] }).onDelete("cascade")]);

export const agentAudit = mysqlTable("agent_audit", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  connection: varchar("connection", { length: 80 }).notNull(),
  operation: varchar("operation", { length: 120 }).notNull(),
  resourceId: varchar("resource_id", { length: 36 }).notNull(),
  ...timestamps(),
}, t => [index("agent_audit_owner_idx").on(t.userId, t.createdAt)]);

export const syncObservations = mysqlTable("sync_observations", {
  userId: userId().references(() => user.id, { onDelete: "cascade" }),
  source: mysqlEnum("source", ["google", "icloud", "sheets", "drive"]).notNull(),
  connectionVersion: int("connection_version").notNull(),
  status: mysqlEnum("status", ["ok", "partial", "error"]).notNull(),
  checkedAt: datetime("checked_at", { mode: "date", fsp: 3 }).notNull(),
}, t => [primaryKey({ columns: [t.userId, t.source] })]);

export const reminderDevices = mysqlTable("reminder_devices", {
  id: id(), userId: userId().references(() => user.id, { onDelete: "cascade" }),
  endpointHash: varchar("endpoint_hash", { length: 64 }).notNull(),
  subscription: text("subscription").notNull(), label: varchar("label", { length: 80 }).notNull(),
  guide: boolean("guide").notNull().default(true), tasks: boolean("tasks").notNull().default(false), habits: boolean("habits").notNull().default(false),
  version: int("version").notNull().default(1), ...timestamps(),
}, t => [uniqueIndex("reminder_endpoint_uq").on(t.endpointHash), index("reminder_owner_idx").on(t.userId)]);

export const reminderDeliveries = mysqlTable("reminder_deliveries", {
  deviceId: varchar("device_id", { length: 36 }).notNull().references(() => reminderDevices.id, { onDelete: "cascade" }),
  messageKey: varchar("message_key", { length: 64 }).notNull(),
  attemptedAt: datetime("attempted_at", { mode: "date", fsp: 3 }).notNull(),
}, t => [primaryKey({ columns: [t.deviceId, t.messageKey] }), index("reminder_attempt_idx").on(t.attemptedAt)]);
