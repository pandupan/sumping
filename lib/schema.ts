import {
  boolean,
  date,
  datetime,
  index,
  int,
  json,
  mediumtext,
  primaryKey,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

const id = (name: string) => varchar(name, { length: 64 });
const authDate = (name: string) => datetime(name, { fsp: 3 });
export const user = mysqlTable("auth_user", {
  id: id("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 191 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull(),
  image: text("image"),
  createdAt: authDate("created_at").notNull(),
  updatedAt: authDate("updated_at").notNull(),
});
export const session = mysqlTable("auth_session", {
  id: id("id").primaryKey(),
  token: varchar("token", { length: 191 }).notNull().unique(),
  userId: id("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  expiresAt: authDate("expires_at").notNull(),
  createdAt: authDate("created_at").notNull(),
  updatedAt: authDate("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
});
export const account = mysqlTable("auth_account", {
  id: id("id").primaryKey(),
  accountId: varchar("account_id", { length: 191 }).notNull(),
  providerId: varchar("provider_id", { length: 64 }).notNull(),
  userId: id("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  password: text("password"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  scope: text("scope"),
  accessTokenExpiresAt: authDate("access_token_expires_at"),
  refreshTokenExpiresAt: authDate("refresh_token_expires_at"),
  createdAt: authDate("created_at").notNull(),
  updatedAt: authDate("updated_at").notNull(),
});
export const verification = mysqlTable("auth_verification", {
  id: id("id").primaryKey(),
  identifier: varchar("identifier", { length: 191 }).notNull(),
  value: text("value").notNull(),
  expiresAt: authDate("expires_at").notNull(),
  createdAt: authDate("created_at"),
  updatedAt: authDate("updated_at"),
});

export const services = mysqlTable("service", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  kind: mysqlEnum("kind", ["guest", "partner", "complaint"]).notNull(),
  description: varchar("description", { length: 180 }).notNull(),
  purposes: json("purposes").$type<string[]>().notNull(),
  active: boolean("active").default(true).notNull(),
});
// Profiles are immutable so issued tickets retain their assigned name and portrait.
export const officers = mysqlTable("officer", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  portrait: mediumtext("portrait"),
});
export const assignments = mysqlTable(
  "officer_assignment",
  {
    serviceId: int("service_id")
      .notNull()
      .references(() => services.id),
    purpose: varchar("purpose", { length: 50 }).notNull(),
    officerId: int("officer_id")
      .notNull()
      .references(() => officers.id),
  },
  (t) => [primaryKey({ columns: [t.serviceId, t.purpose] })],
);

export const partnerVisits = mysqlTable(
  "partner_visit",
  {
    id: int("id").autoincrement().primaryKey(),
    requestKey: varchar("request_key", { length: 36 }).notNull().unique(),
    partnerId: int("partner_id").notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    serviceName: varchar("service_name", { length: 80 }).notNull(),
    purpose: varchar("purpose", { length: 50 }).notNull(),
    photo: varchar("photo", { length: 50 }).notNull(),
    createdAt: datetime("created_at", { mode: "string" }).notNull(),
  },
  (t) => [index("partner_visit_created_at").on(t.createdAt)],
);

export const days = mysqlTable("queue_day", {
  day: date("day", { mode: "string" }).primaryKey(),
  lastNumber: int("last_number").notNull().default(0),
  callVersion: int("call_version").notNull().default(0),
});
export const tickets = mysqlTable(
  "ticket",
  {
    id: int("id").autoincrement().primaryKey(),
    printState: mysqlEnum("print_state", ["ready", "claimed", "submitted"])
      .default("ready")
      .notNull(),
    requestKey: varchar("request_key", { length: 36 }).notNull().unique(),
    day: date("day", { mode: "string" }).notNull(),
    number: int("number").notNull(),
    serviceId: int("service_id")
      .notNull()
      .references(() => services.id),
    officerId: int("officer_id").references(() => officers.id),
    serviceName: varchar("service_name", { length: 80 }).notNull(),
    kind: mysqlEnum("kind", ["guest", "partner", "complaint"]).notNull(),
    visitId: int("visit_id"),
    name: varchar("name", { length: 100 }).notNull(),
    purpose: varchar("purpose", { length: 50 }).notNull(),
    status: mysqlEnum("status", [
      "waiting",
      "called",
      "serving",
      "done",
      "skipped",
    ])
      .default("waiting")
      .notNull(),
    createdAt: datetime("created_at", { mode: "string" }).notNull(),
    calledAt: datetime("called_at", { mode: "string" }),
    firstCalledAt: datetime("first_called_at", { mode: "string" }),
    callOrder: int("call_order"),
    servingAt: datetime("serving_at", { mode: "string" }),
    serviceSeconds: int("service_seconds"),
    closedAt: datetime("closed_at", { mode: "string" }),
  },
  (t) => [
    uniqueIndex("ticket_day_number").on(t.day, t.number),
    index("ticket_day_status").on(t.day, t.status),
    index("ticket_day_call").on(t.day, t.callOrder),
  ],
);
export const complaints = mysqlTable("complaint", {
  id: int("id").autoincrement().primaryKey(),
  phone: varchar("phone", { length: 20 }).notNull(),
  email: varchar("email", { length: 75 }).notNull(),
  detail: text("detail").notNull(),
  photo: varchar("photo", { length: 50 }).notNull(),
});
