CREATE TABLE server_observations (
 resource_id TEXT PRIMARY KEY NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL,
 observed_at INTEGER NOT NULL,
 received_at INTEGER NOT NULL,
 facts TEXT NOT NULL,
 collection_mode TEXT NOT NULL
);
CREATE INDEX idx_server_observations_owner ON server_observations(user_id);
CREATE TABLE inventory_reconcile_runs (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 started_at INTEGER NOT NULL,
 completed_at INTEGER NOT NULL,
 summary TEXT NOT NULL
);
CREATE INDEX idx_inventory_reconcile_runs_owner ON inventory_reconcile_runs(user_id,completed_at);
CREATE TABLE inventory_reconcile_changes (
 id TEXT PRIMARY KEY NOT NULL,
 run_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 resource_id TEXT,
 kind TEXT NOT NULL,
 before_json TEXT NOT NULL,
 after_json TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX idx_inventory_reconcile_changes_run ON inventory_reconcile_changes(run_id);
CREATE TABLE inventory_asset_bindings (
 user_id TEXT NOT NULL,
 resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
 source_id TEXT NOT NULL,
 asset_id TEXT NOT NULL,
 binding_basis TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(user_id,resource_id)
);
CREATE UNIQUE INDEX idx_inventory_asset_unique ON inventory_asset_bindings(user_id,source_id,asset_id);
