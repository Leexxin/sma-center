import test from "node:test";
import assert from "node:assert/strict";
import {
  resourceTags,
  aggregateDiskIO,
  formatBytes,
  formatUptime,
} from "../lib/resource-presentation.ts";
import type { LiveSnapshot } from "../lib/sma-metrics.ts";
test("same server facts yield the same tags regardless of enrollment route", () => {
  const snapshot = {
    host: { os: "linux", osName: "Ubuntu 24.04", architecture: "amd64" },
  } as LiveSnapshot;
  assert.deepEqual(resourceTags({ kind: "server" }, snapshot), [
    "server",
    "linux",
    "ubuntu",
    "amd64",
  ]);
  assert.deepEqual(resourceTags({ kind: "site" }), ["site"]);
  assert.deepEqual(resourceTags({ kind: "tool" }), ["site"]);
  assert.deepEqual(
    resourceTags({ kind: "database", database: { service: "PostgreSQL" } }),
    ["database", "postgresql"],
  );
});
test("unavailable metrics stay unknown while genuine zero rates remain zero", () => {
  assert.deepEqual(aggregateDiskIO(null), { read: null, write: null });
  const snapshot = {
    metrics: {
      diskRates: [
        { device: "sda", readBytesPerS: 0, writeBytesPerS: 1024 },
        { device: "sdb", readBytesPerS: 2048 },
      ],
    },
  } as LiveSnapshot;
  assert.deepEqual(aggregateDiskIO(snapshot), { read: 2048, write: 1024 });
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(null), "—");
  assert.equal(formatUptime(90061), "1 天 1 小时");
});
