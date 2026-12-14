import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { verify, createPublicKey } from "node:crypto";
import { syncApplicationSites } from "../deploy/resource-sources.mjs";
import { Notifications } from "../deploy/notifications.mjs";
import { AgentFleet } from "../deploy/agent-fleet.mjs";
const directory = mkdtempSync(join(tmpdir(), "sma-fleet-"));
process.env.SMA_CENTER_DATA_DIR = directory;
const {
  env: { DB: db },
} = await import("../deploy/sqlite-env.mjs");
const owner = "selfhost:admin";
test("SSO sites adopt existing IDs, preserve custom data and boards; hidden sources never respawn", async () => {
  await db
    .prepare(
      "INSERT INTO resources(id,user_id,kind,name,url,description,category,status,note,pinned,cpu_usage,temperature,memory_usage,disk_usage,agent_url,created_at,updated_at) VALUES('site',?,'site','Custom site','https://app.test/','Description','QA','unknown','Note',1,0,0,0,0,'',1,1)",
    )
    .bind(owner)
    .run();
  const client = {
    client_id: "app",
    name: "SSO name",
    entry_url: "https://app.test/",
    secret_sha256: "DO_NOT_COPY",
  };
  await syncApplicationSites(db, owner, [client]);
  await syncApplicationSites(db, owner, [client]);
  assert.equal(
    (await db.prepare("SELECT count(*) n FROM resources").first()).n,
    1,
  );
  assert.equal(
    (await db.prepare("SELECT name FROM resources WHERE id='site'").first())
      .name,
    "Custom site",
  );
  await syncApplicationSites(db, owner, [
    { ...client, entry_url: "https://app.test/login" },
  ]);
  const r = await db.prepare("SELECT * FROM resources WHERE id='site'").first();
  assert.equal(r.url, "https://app.test/login");
  assert.equal(r.note, "Note");
  assert.equal(r.pinned, 1);
  assert(!JSON.stringify(r).includes("DO_NOT_COPY"));
  await syncApplicationSites(db, owner, []);
  assert.equal(
    (await db.prepare("SELECT active FROM resource_sources").first()).active,
    0,
  );
  await db.prepare("UPDATE resource_sources SET hidden=1").run();
  await db.prepare("DELETE FROM resources WHERE id='site'").run();
  await syncApplicationSites(db, owner, [client]);
  assert.equal(
    (await db.prepare("SELECT count(*) n FROM resources").first()).n,
    0,
  );
});
let now = Date.now();
const id = "12345678-1234-1234-1234-123456789012";
const snapshot = {
  host: { os: "linux", architecture: "amd64" },
  agentVersion: "v0.2.11",
};
const enrollment = {
  bound: () => true,
  ticket: async (key) => (key === "a".repeat(43) ? { resourceId: id } : null),
  decide: async () => {
    throw Error("SHOULD_NOT_AUTO_ACCEPT");
  },
};
const fleet = new AgentFleet({ db, directory, enrollment, now: () => now });
async function call(
  path,
  method = "GET",
  body = null,
  browser = false,
  userId = owner,
) {
  const request = Readable.from(
    body === null
      ? []
      : [Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body))],
  );
  request.method = method;
  request.headers = { authorization: "Bearer " + "a".repeat(43) };
  let status, result;
  const response = {
    writeHead(s) {
      status = s;
    },
    end(b) {
      try {
        result = JSON.parse(b);
      } catch {
        result = b;
      }
    },
  };
  const url = new URL("http://center" + path);
  await (browser
    ? fleet.browser(request, response, url, userId)
    : fleet.machine(request, response, url));
  return { status, body: result };
}
test("only accepted Linux nodes with a worker can receive signed upgrades; foreign owners cannot queue", async () => {
  await db
    .prepare(
      "INSERT INTO resources(id,user_id,kind,name,url,description,category,status,note,pinned,cpu_usage,temperature,memory_usage,disk_usage,agent_url,created_at,updated_at) VALUES(?,?,'server','Linux','','','QA','unknown','',0,0,0,0,0,'',1,1)",
    )
    .bind(id, owner)
    .run();
  await db
    .prepare(
      "INSERT INTO agent_reports(id,user_id,name,agent_url,state,snapshot,last_seen,created_at,resource_id) VALUES(?,?,'Linux','','accepted',?,1,1,?)",
    )
    .bind(id, owner, JSON.stringify(snapshot), id)
    .run();
  const archive = Buffer.concat([Buffer.from("!<arch>\n"), Buffer.alloc(20)]);
  assert.equal(
    (
      await call(
        "/api/agent-fleet/packages?version=0.2.12&architecture=amd64",
        "POST",
        archive,
        true,
      )
    ).status,
    201,
  );
  const pkg = (await db.prepare("SELECT * FROM agent_update_packages").first())
    .id;
  await assert.rejects(fleet.queue(owner, id, pkg), /NODE_NOT_READY/);
  assert.equal(
    (
      await call("/api/agent-managed/poll", "POST", {
        nodeId: id,
        workerVersion: "1",
        installedVersion: "v0.2.11",
        architecture: "amd64",
        packageKind: "deb",
      })
    ).status,
    200,
  );
  await assert.rejects(fleet.queue("other", id, pkg), /NOT_FOUND/);
  const job = await fleet.queue(owner, id, pkg);
  await assert.rejects(fleet.queue(owner, id, pkg), /UPDATE_ALREADY_ACTIVE/);
  const poll = await call("/api/agent-managed/poll", "POST", {
    nodeId: id,
    workerVersion: "1",
    installedVersion: "v0.2.11",
    architecture: "amd64",
    packageKind: "deb",
  });
  const envelope = poll.body.job;
  const data = Buffer.from(envelope.manifest, "base64url");
  assert(
    verify(
      null,
      data,
      createPublicKey(fleet.key),
      Buffer.from(envelope.signature, "base64"),
    ),
  );
  assert.equal(JSON.parse(data).nodeId, id);
  const progress = {
    sequence: 1,
    state: "downloading",
    progress: 15,
    line: "Downloading package",
  };
  assert.equal(
    (await call(`/api/agent-managed/jobs/${job}/progress`, "POST", progress))
      .status,
    200,
  );
  assert.equal(
    (await call(`/api/agent-managed/jobs/${job}/progress`, "POST", progress))
      .body.duplicate,
    true,
  );
  assert.equal(
    (
      await call(`/api/agent-managed/jobs/${job}/progress`, "POST", {
        ...progress,
        sequence: 2,
        state: "preparing",
        progress: 5,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call(`/api/agent-managed/jobs/${job}/progress`, "POST", {
        ...progress,
        sequence: 2,
        line: "Bearer secret=abc",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call(
        `/api/agent-fleet/jobs/${job}/logs`,
        "GET",
        null,
        true,
        "other",
      )
    ).status,
    404,
  );
  await db
    .prepare("UPDATE agent_reports SET snapshot=? WHERE id=?")
    .bind(JSON.stringify({ ...snapshot, host: { os: "windows" } }), id)
    .run();
  assert.equal((await call("/api/agent-managed/poll", "POST", {})).status, 401);
  await db
    .prepare("UPDATE agent_reports SET snapshot=? WHERE id=?")
    .bind(JSON.stringify(snapshot), id)
    .run();
});
test("notification overlay separates read/archive from host approval and isolates owner actions", async () => {
  const service = new Notifications(db, enrollment, () => now);
  const rows = await service.list(owner);
  const notice = rows.find((r) => r.type === "discovery");
  assert(notice);
  await service.act(owner, { ids: [notice.id], action: "archive" });
  assert.equal(
    (await service.list(owner)).find((r) => r.id === notice.id).archived,
    true,
  );
  assert.equal(
    (
      await db
        .prepare("SELECT state FROM agent_reports WHERE id=?")
        .bind(id)
        .first()
    ).state,
    "accepted",
  );
  await service.act(owner, { ids: [notice.id], action: "read" });
  await service.act(owner, { ids: [notice.id], action: "star" });
  const updated = (await service.list(owner)).find((r) => r.id === notice.id);
  assert(updated.read && updated.starred);
  await assert.rejects(
    service.act("other", { ids: [notice.id], action: "read" }),
    /NOT_FOUND/,
  );
  await assert.rejects(
    service.act(owner, { ids: [notice.id, notice.id], action: "read" }),
    /INVALID_ACTION/,
  );
});
test('offline tasks expire without worker contact and terminal retries cannot overwrite failure',async()=>{
 now+=86400001;
 const result=await call('/api/agent-fleet','GET',null,true);
 const job=result.body.jobs[0];assert.equal(job.state,'failed');assert.equal(job.failureCode,'TASK_EXPIRED');
 const late=await call(`/api/agent-managed/jobs/${job.id}/progress`,'POST',{sequence:2,state:'succeeded',progress:100,line:'SMA service healthy at target version'});
 assert.equal(late.body.closed,true);assert.equal((await db.prepare('SELECT state FROM agent_update_jobs WHERE id=?').bind(job.id).first()).state,'failed');
 await db.prepare('UPDATE agent_reports SET resource_id=NULL WHERE id=?').bind(id).run();
 const notice=(await new Notifications(db,enrollment).list(owner)).find(r=>r.type==='discovery');assert.equal(notice.state,'removed');
});
