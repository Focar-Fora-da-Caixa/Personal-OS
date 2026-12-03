import { sql } from "drizzle-orm";
import { boolean, check, datetime, index, int, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

const id = () => varchar("id", { length: 36 }).primaryKey();
const userId = () => varchar("user_id", { length: 36 }).notNull();
const timestamps = () => ({
  createdAt: datetime("created_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()),
  updatedAt: datetime("updated_at", { mode: "date", fsp: 3 }).notNull().$defaultFn(() => new Date()).$onUpdate(() => new Date()),
});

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

