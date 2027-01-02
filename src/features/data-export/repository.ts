import { asc, eq, getTableColumns, type AnyColumn } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/mysql-core";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { EXPORT_VERSION, MAX_EXPORT_BYTES, MAX_EXPORT_ROWS, type AccountExport, type ExportRows } from "./domain";

// Explicit allowlist. Auth accounts, sessions, OAuth states, grants and import previews never enter this loop.
const ownedTables = { browserShortcutFolders: s.browserShortcutFolders, browserShortcuts: s.browserShortcuts, guidePreferences: s.guidePreferences, guideSteps: s.guideSteps, identityTraits: s.identityTraits, identityGoals: s.identityGoals, identityHabits: s.identityHabits, dayFlowTemplates: s.dayFlowTemplates, dayFlows: s.dayFlows, driveGroups: s.driveGroups, driveShortcuts: s.driveShortcuts, driveProjects: s.driveProjects, driveSkills: s.driveSkills, skills: s.skills, studySessions: s.studySessions, skillResources: s.skillResources, skillGoals: s.skillGoals, skillHabits: s.skillHabits, skillProjects: s.skillProjects, preferences: s.preferences, values: s.personalValues, areas: s.areas, goals: s.goals, goalProgressEvents: s.goalProgressEvents, projects: s.projects, projectGoals: s.projectGoals, tasks: s.tasks, taskGoals: s.taskGoals, taskEvents: s.taskEvents, taskRecurrences: s.taskRecurrenceRules, dailyPlans: s.dailyPlans, dailyPriorities: s.dailyPriorities, weeklyPlans: s.weeklyPlans, weeklyPriorities: s.weeklyPriorities, habits: s.habits, habitGoals: s.habitGoals, habitSchedules: s.habitSchedules, habitPauses: s.habitPauses, habitLogs: s.habitLogs, reviews: s.reviews, reviewEvents: s.reviewEvents, journal: s.journalEntries, journalGoals: s.journalGoals, journalProjects: s.journalProjects, journalReviews: s.journalReviews, financeAccounts: s.financeAccounts, financeCategories: s.financeCategories, financeTransfers: s.financeTransfers, financeTransactions: s.financeTransactions, financeEvents: s.financeEvents, financeBudgets: s.financeBudgets, financeRecurrences: s.financeRecurrenceRules, financePlanLines: s.financePlanLines, financePlanValues: s.financePlanValues } as const;
const BATCH_SIZE = 50;
export async function readAccountExport(db: MySql2Database<typeof s>, userId: string): Promise<AccountExport> {
  return db.transaction(async tx => {
    const [profile] = await tx.select({ id: s.user.id, name: s.user.name, email: s.user.email, createdAt: s.user.createdAt }).from(s.user).where(eq(s.user.id, userId));
    if (!profile) throw new DomainError("Entre novamente para exportar seus dados.");
    const datasets: Record<string, ExportRows> = {}; let bytes = Buffer.byteLength(JSON.stringify(profile)), totalRows = 0;
    function add(name: string, rows: ExportRows) {
      bytes += Buffer.byteLength(JSON.stringify(rows), "utf8"); totalRows += rows.length;
      if (bytes > MAX_EXPORT_BYTES || totalRows > MAX_EXPORT_ROWS) throw new DomainError("Sua conta excedeu o limite desta exportação. Entre em contato para obter uma exportação completa.");
      (datasets[name] ??= []).push(...rows);
    }
    for (const [name, table] of Object.entries(ownedTables)) {
      datasets[name] = [];
      const columns = Object.values(getTableColumns(table)), declared = getTableConfig(table).primaryKeys.flatMap(key => key.columns);
      const keys: AnyColumn[] = declared.length ? declared : columns.filter(column => column.primary);
      for (let offset = 0; ; offset += BATCH_SIZE) {
        const rows = await tx.select().from(table).where(eq(table.userId, userId)).orderBy(...keys.map(column => asc(column))).limit(BATCH_SIZE).offset(offset);
        add(name, rows); if (rows.length < BATCH_SIZE) break;
      }
    }
    // Integration metadata is selected field-by-field; credential columns are never read.
    add("reminderDevices", await tx.select({ id: s.reminderDevices.id, label: s.reminderDevices.label, guide: s.reminderDevices.guide, tasks: s.reminderDevices.tasks, habits: s.reminderDevices.habits, createdAt: s.reminderDevices.createdAt }).from(s.reminderDevices).where(eq(s.reminderDevices.userId, userId)));
    const google = await tx.select({ id: s.googleConnections.id, state: s.googleConnections.state }).from(s.googleConnections).where(eq(s.googleConnections.userId, userId)); add("googleCalendarConnection", google);
    add("googleCalendarSelections", await tx.select({ connectionId: s.googleCalendarSelections.connectionId, calendarId: s.googleCalendarSelections.calendarId, title: s.googleCalendarSelections.title, color: s.googleCalendarSelections.color }).from(s.googleCalendarSelections).innerJoin(s.googleConnections, eq(s.googleConnections.id, s.googleCalendarSelections.connectionId)).where(eq(s.googleConnections.userId, userId)));
    add("icloudCalendarConnection", await tx.select({ id: s.icloudConnections.id, state: s.icloudConnections.state, email: s.icloudConnections.email }).from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId)));
    add("icloudCalendarSelections", await tx.select({ connectionId: s.icloudCalendarSelections.connectionId, calendarId: s.icloudCalendarSelections.calendarId, title: s.icloudCalendarSelections.title, color: s.icloudCalendarSelections.color }).from(s.icloudCalendarSelections).innerJoin(s.icloudConnections, eq(s.icloudConnections.id, s.icloudCalendarSelections.connectionId)).where(eq(s.icloudConnections.userId, userId)));
    add("sheetsConnection", await tx.select({ id: s.googleSheetsConnections.id, state: s.googleSheetsConnections.state }).from(s.googleSheetsConnections).where(eq(s.googleSheetsConnections.userId, userId)));
    add("sheetsBinding", await tx.select({ userId: s.googleSheetBindings.userId, spreadsheetId: s.googleSheetBindings.spreadsheetId, title: s.googleSheetBindings.title, sheetId: s.googleSheetBindings.sheetId, sheetTitle: s.googleSheetBindings.sheetTitle }).from(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId, userId)));
    return { format: "personal-os-account", formatVersion: EXPORT_VERSION, exportedAt: new Date().toISOString(), profile, datasets, counts: Object.fromEntries(Object.entries(datasets).map(([name, rows]) => [name, rows.length])), excluded: ["Senhas, tokens e sessões", "Pré-visualizações e intenções temporárias de importação/exportação", "Conteúdo externo de calendários e arquivos não armazenado no app"] };
  // REPEATABLE READ fixes the snapshot at the first SELECT. A single START
  // TRANSACTION option avoids Drizzle concatenating incompatible MariaDB options.
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
