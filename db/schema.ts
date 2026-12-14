import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    userId: text("user_id").primaryKey(),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    firstSeenAt: integer("first_seen_at").notNull(),
    lastSeenAt: integer("last_seen_at").notNull(),
  },
  (table) => [index("idx_users_email").on(table.email)],
);

export const resources = sqliteTable(
  "resources",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    kind: text("kind", {
      enum: ["tool", "site", "server", "database", "middleware"],
    }).notNull(),
    name: text("name").notNull(),
    url: text("url").notNull(),
    siteIcon: text("site_icon").notNull().default(""),
    siteIconSource: text("site_icon_source").notNull().default(""),
    databaseConfig: text("database_config").notNull().default("{}"),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("其他"),
    status: text("status", {
      enum: ["online", "warning", "offline", "unknown"],
    })
      .notNull()
      .default("unknown"),
    note: text("note").notNull().default(""),
    pinned: integer("pinned", { mode: "boolean" }).notNull().default(false),
    cpuUsage: integer("cpu_usage").notNull().default(0),
    temperature: integer("temperature").notNull().default(0),
    memoryUsage: integer("memory_usage").notNull().default(0),
    diskUsage: integer("disk_usage").notNull().default(0),
    agentUrl: text("agent_url").notNull().default(""),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("idx_resources_user_kind").on(table.userId, table.kind),
    index("idx_resources_user_updated").on(table.userId, table.updatedAt),
  ],
);

export const agentCredentials = sqliteTable(
  "agent_credentials",
  {
    resourceId: text("resource_id")
      .primaryKey()
      .references(() => resources.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    ciphertext: text("ciphertext").notNull(),
    iv: text("iv").notNull(),
    keyVersion: integer("key_version").notNull().default(1),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("idx_agent_credentials_user").on(table.userId)],
);

export const databaseCredentials = sqliteTable("database_credentials", {
  resourceId: text("resource_id").primaryKey().references(() => resources.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  ciphertext: text("ciphertext").notNull(),
  iv: text("iv").notNull(),
  keyVersion: integer("key_version").notNull().default(1),
  updatedAt: integer("updated_at").notNull(),
}, table => [index("idx_database_credentials_user").on(table.userId)]);

export const userPreferences = sqliteTable("user_preferences", {
  userId: text("user_id").primaryKey(),
  pageName: text("page_name").notNull().default("我的工具站"),
  greeting: text("greeting").notNull().default("今天想从哪里开始？"),
  accent: text("accent").notNull().default("cyan"),
  density: text("density", { enum: ["comfortable", "compact"] })
    .notNull()
    .default("comfortable"),
  theme: text("theme", { enum: ["dark", "light"] })
    .notNull()
    .default("dark"),
  sidebarCollapsed: integer("sidebar_collapsed", { mode: "boolean" })
    .notNull()
    .default(false),
  navOrder: text("nav_order").notNull().default('["tool","site","server"]'),
  updatedAt: integer("updated_at").notNull(),
});

export const dashboards = sqliteTable(
  "dashboards",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    revision: integer("revision").notNull().default(0),
    widgets: text("widgets").notNull().default("[]"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("idx_dashboards_owner").on(table.userId, table.createdAt)],
);
export const monitorSamples = sqliteTable(
  "monitor_samples",
  {
    resourceId: text("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    timestamp: integer("timestamp").notNull(),
    quality: text("quality").notNull(),
    payload: text("payload").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.timestamp] }),
    index("idx_monitor_owner").on(table.userId, table.timestamp),
  ],
);
export const monitorEvents = sqliteTable(
  "monitor_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    resourceId: text("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    startedAt: integer("started_at").notNull(),
    recoveredAt: integer("recovered_at"),
    acknowledgedAt: integer("acknowledged_at"),
    mutedUntil: integer("muted_until"),
  },
  (table) => [
    uniqueIndex("idx_monitor_event_active")
      .on(table.resourceId, table.kind)
      .where(sql`${table.recoveredAt} IS NULL`),
    index("idx_monitor_event_owner").on(table.userId, table.startedAt),
  ],
);

export const cardDefinitions = sqliteTable(
  "card_definitions",
  {
    userId: text("user_id").notNull(),
    id: text("id").notNull(),
    manifest: text("manifest").notNull(),
    revision: integer("revision").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.id] })],
);
export const cardStates = sqliteTable(
  "card_states",
  {
    boardId: text("board_id")
      .notNull()
      .references(() => dashboards.id, { onDelete: "cascade" }),
    widgetId: text("widget_id").notNull(),
    userId: text("user_id").notNull(),
    state: text("state").notNull().default("{}"),
    revision: integer("revision").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.boardId, table.widgetId] })],
);

// Latest normalized push sample and the owner's explicit onboarding decision.
export const agentReports = sqliteTable("agent_reports", {
  reportKeyHash: text("report_key_hash"),
  keyRevoked: integer("key_revoked", { mode: "boolean" }).notNull().default(false),
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  agentUrl: text("agent_url").notNull().default(""),
  state: text("state").notNull().default("pending"),
  snapshot: text("snapshot").notNull(),
  lastSeen: integer("last_seen").notNull(),
  createdAt: integer("created_at").notNull(),
  resourceId: text("resource_id").references(() => resources.id, { onDelete: "set null" }),
}, table => [index("idx_agent_reports_owner").on(table.userId, table.state),uniqueIndex("idx_agent_reports_key").on(table.reportKeyHash)]);

export const serverObservations = sqliteTable("server_observations", {
  resourceId: text("resource_id").primaryKey().references(() => resources.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(), observedAt: integer("observed_at").notNull(),
  receivedAt: integer("received_at").notNull(), facts: text("facts").notNull(), collectionMode: text("collection_mode").notNull(),
}, table => [index("idx_server_observations_owner").on(table.userId)]);
export const inventoryReconcileRuns = sqliteTable("inventory_reconcile_runs", {
  id: text("id").primaryKey(), userId: text("user_id").notNull(), startedAt: integer("started_at").notNull(),
  completedAt: integer("completed_at").notNull(), summary: text("summary").notNull(),
}, table => [index("idx_inventory_reconcile_runs_owner").on(table.userId,table.completedAt)]);
export const inventoryReconcileChanges = sqliteTable("inventory_reconcile_changes", {
  id: text("id").primaryKey(), runId: text("run_id").notNull(), userId: text("user_id").notNull(),
  resourceId: text("resource_id"), kind: text("kind").notNull(), beforeJson: text("before_json").notNull(),
  afterJson: text("after_json").notNull(), createdAt: integer("created_at").notNull(),
}, table => [index("idx_inventory_reconcile_changes_run").on(table.runId)]);
export const inventoryAssetBindings = sqliteTable("inventory_asset_bindings", {
  userId: text("user_id").notNull(), resourceId: text("resource_id").notNull().references(() => resources.id, {onDelete:"cascade"}),
  sourceId: text("source_id").notNull(), assetId: text("asset_id").notNull(), bindingBasis: text("binding_basis").notNull(),updatedAt:integer("updated_at").notNull(),
}, table => [primaryKey({columns:[table.userId,table.resourceId]}),uniqueIndex("idx_inventory_asset_unique").on(table.userId,table.sourceId,table.assetId)]);
