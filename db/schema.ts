import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable("rooms", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  yy: text("yy").notNull().default(""),
  host: text("host").notNull(),
  heat: integer("heat").notNull().default(0),
  players: integer("players").notNull().default(1),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  closed: integer("closed", {mode:"boolean"}).notNull().default(false),
  kind: text("kind", {enum:["duel","match"]}).notNull().default("duel")
}, (r) => [
  index("rooms_expiration").on(r.expiresAt),
  index("rooms_code_expiration").on(r.code,r.expiresAt),
  index("rooms_host_expiration").on(r.host,r.expiresAt)
]);
