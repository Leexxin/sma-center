import {
  generateKeyPairSync,
  createPrivateKey,
  createPublicKey,
  sign,
  createHash,
  randomUUID,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const terminal = ["succeeded", "failed", "canceled"];
const stages = [
  "queued",
  "preparing",
  "downloading",
  "verifying",
  "installing",
  "restoring",
  "succeeded",
];
const safeLines = new Set([
  "Worker accepted signed task",
  "Downloading package",
  "SHA256 and length verified",
  "Installing verified SMA Debian package",
  "Original configuration restored; checking running version",
  "SMA service healthy at target version",
  "Update stopped; inspect node locally",
]);
const versionPattern = /^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?$/;
export function compareVersions(a, b) {
  const x = a.replace(/^v/, "").split(/[.-]/),
    y = b.replace(/^v/, "").split(/[.-]/);
  for (let i = 0; i < 3; i++) {
    const d = Number(x[i]) - Number(y[i]);
    if (d) return Math.sign(d);
  }
  if (x.length === 3 && y.length > 3) return 1;
  if (y.length === 3 && x.length > 3) return -1;
  return a === b ? 0 : a.localeCompare(b, undefined, { numeric: true });
}
export async function boundedJSON(request, limit = 32768) {
  return JSON.parse((await readBody(request, limit)).toString("utf8"));
}
async function readBody(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const c of request) {
    size += c.length;
    if (size > limit) throw Error("BODY_TOO_LARGE");
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
const reply = (response, status, body) => {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
};
export class AgentFleet {
  constructor({ db, directory, enrollment, now = Date.now }) {
    Object.assign(this, { db, enrollment, now });
    this.directory = join(directory, "agent-fleet");
    mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    const file = join(this.directory, "signing-key.pem");
    if (!existsSync(file)) {
      const { privateKey } = generateKeyPairSync("ed25519");
      writeFileSync(file, privateKey.export({ type: "pkcs8", format: "pem" }), {
        mode: 0o600,
        flag: "wx",
      });
    }
    this.key = createPrivateKey(readFileSync(file));
    this.publicKey = createPublicKey(this.key)
      .export({ type: "spki", format: "der" })
      .subarray(-32)
      .toString("base64");
  }
  async node(userId, id) {
    return this.db
      .prepare(
        "SELECT r.id,r.name,a.id AS reportId,a.snapshot,n.worker_version AS workerVersion,n.installed_version AS installedVersion,n.architecture,n.package_kind AS packageKind,n.last_seen AS lastSeen FROM resources r LEFT JOIN agent_reports a ON a.resource_id=r.id AND a.user_id=r.user_id AND a.state='accepted' LEFT JOIN agent_update_nodes n ON n.resource_id=r.id AND n.user_id=r.user_id WHERE r.user_id=? AND r.id=? AND r.kind='server'",
      )
      .bind(userId, id)
      .first();
  }
  async expire(userId) {
    await this.db
      .prepare(
        "UPDATE agent_update_jobs SET state='failed',failure_code='TASK_EXPIRED',finished_at=?,updated_at=? WHERE user_id=? AND created_at<? AND state NOT IN ('succeeded','failed','canceled')",
      )
      .bind(this.now(), this.now(), userId, this.now() - 86400000)
      .run();
  }
  async queue(userId, resourceId, packageId) {
    await this.expire(userId);
    const node = await this.node(userId, resourceId);
    const pkg = await this.db
      .prepare("SELECT * FROM agent_update_packages WHERE id=? AND user_id=?")
      .bind(packageId, userId)
      .first();
    if (!node || !pkg) throw Error("NOT_FOUND");
    const snapshot = node.snapshot ? JSON.parse(node.snapshot) : null;
    if (
      snapshot?.host.os !== "linux" ||
      !node.workerVersion ||
      this.now() - node.lastSeen > 45000
    )
      throw Error("NODE_NOT_READY");
    if (
      node.architecture !== pkg.architecture ||
      node.packageKind !== pkg.package_kind ||
      compareVersions(pkg.version, node.installedVersion) <= 0
    )
      throw Error("INCOMPATIBLE_PACKAGE");
    const active = await this.db
      .prepare(
        "SELECT id FROM agent_update_jobs WHERE resource_id=? AND state NOT IN ('succeeded','failed','canceled')",
      )
      .bind(resourceId)
      .first();
    if (active) throw Error("UPDATE_ALREADY_ACTIVE");
    const now = this.now(),
      id = randomUUID();
    const data = {
      schemaVersion: 1,
      jobId: id,
      nodeId: resourceId,
      version: pkg.version,
      architecture: pkg.architecture,
      packageKind: pkg.package_kind,
      name: pkg.name,
      size: pkg.size,
      sha256: pkg.sha256,
      issuedAt: now,
      expiresAt: now + 86400000,
      downloadPath: `/api/agent-managed/jobs/${id}/package`,
    };
    const manifest = Buffer.from(JSON.stringify(data)).toString("base64url"),
      signature = sign(
        null,
        Buffer.from(manifest, "base64url"),
        this.key,
      ).toString("base64");
    await this.db
      .prepare(
        "INSERT INTO agent_update_jobs(id,user_id,resource_id,package_id,state,progress,manifest,signature,created_at,updated_at) VALUES(?,?,?,?,'queued',0,?,?,?,?)",
      )
      .bind(id, userId, resourceId, packageId, manifest, signature, now, now)
      .run();
    return id;
  }
  async machine(request, response, url) {
    if (!url.pathname.startsWith("/api/agent-managed/")) return false;
    if (request.headers.origin || request.headers.cookie) {
      reply(response, 403, { code: "MACHINE_AUTH_REQUIRED" });
      return true;
    }
    const key = String(request.headers.authorization || "").match(
      /^Bearer ([A-Za-z0-9_-]{43})$/,
    )?.[1];
    try {
      const ticket = await this.enrollment.ticket(key);
      if (!ticket || ticket.revoked || !this.enrollment.bound())
        throw Error("UNAUTHORIZED");
      const report = await this.db
        .prepare(
          "SELECT * FROM agent_reports WHERE id=? AND state='accepted' AND resource_id IS NOT NULL",
        )
        .bind(ticket.resourceId)
        .first();
      if (!report || JSON.parse(report.snapshot).host.os !== "linux")
        throw Error("UNAUTHORIZED");
      const userId = report.user_id,
        nodeId = report.resource_id;
      if (
        url.pathname === "/api/agent-managed/poll" &&
        request.method === "POST"
      ) {
        const b = await boundedJSON(request);
        if (
          b.nodeId !== nodeId ||
          !versionPattern.test(
            String(b.installedVersion || "").replace(/^v/, ""),
          ) ||
          !["amd64", "arm64"].includes(b.architecture) ||
          b.packageKind !== "deb" ||
          b.workerVersion !== "1"
        )
          throw Error("INVALID_WORKER");
        await this.db
          .prepare(
            "INSERT INTO agent_update_nodes(resource_id,user_id,report_id,worker_version,installed_version,architecture,package_kind,last_seen) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(resource_id) DO UPDATE SET worker_version=excluded.worker_version,installed_version=excluded.installed_version,architecture=excluded.architecture,package_kind=excluded.package_kind,last_seen=excluded.last_seen",
          )
          .bind(
            nodeId,
            userId,
            report.id,
            b.workerVersion,
            b.installedVersion,
            b.architecture,
            b.packageKind,
            this.now(),
          )
          .run();
        const job = await this.db
          .prepare(
            "SELECT * FROM agent_update_jobs WHERE resource_id=? AND user_id=? AND state NOT IN ('succeeded','failed','canceled') ORDER BY created_at LIMIT 1",
          )
          .bind(nodeId, userId)
          .first();
        if (
          job &&
          JSON.parse(Buffer.from(job.manifest, "base64url")).expiresAt <
            this.now()
        ) {
          await this.db
            .prepare(
              "UPDATE agent_update_jobs SET state='failed',failure_code='TASK_EXPIRED',finished_at=?,updated_at=? WHERE id=?",
            )
            .bind(this.now(), this.now(), job.id)
            .run();
          reply(response, 200, { job: null });
        } else
          reply(response, 200, {
            job: job
              ? { manifest: job.manifest, signature: job.signature }
              : null,
          });
        return true;
      }
      const m = url.pathname.match(
        /^\/api\/agent-managed\/jobs\/([a-f0-9-]{36})\/(package|progress)$/,
      );
      if (!m) throw Error("NOT_FOUND");
      const job = await this.db
        .prepare(
          "SELECT j.*,p.sha256,p.size,p.name FROM agent_update_jobs j JOIN agent_update_packages p ON p.id=j.package_id WHERE j.id=? AND j.resource_id=? AND j.user_id=?",
        )
        .bind(m[1], nodeId, userId)
        .first();
      if (!job) throw Error("NOT_FOUND");
      if (m[2] === "package" && request.method === "GET") {
        if (terminal.includes(job.state)) {
          reply(response, 200, { ok: true, closed: true });
          return true;
        }
        if (
          JSON.parse(Buffer.from(job.manifest, "base64url")).expiresAt <
          this.now()
        )
          throw Error("TASK_CLOSED");
        const bytes = readFileSync(join(this.directory, job.sha256 + ".deb"));
        if (
          bytes.length !== job.size ||
          createHash("sha256").update(bytes).digest("hex") !== job.sha256
        )
          throw Error("PACKAGE_CORRUPT");
        response.writeHead(200, {
          "Content-Type": "application/octet-stream",
          "Content-Length": bytes.length,
          "Cache-Control": "no-store",
        });
        response.end(bytes);
        return true;
      }
      if (m[2] === "progress" && request.method === "POST") {
        const b = await boundedJSON(request);
        if (
          ![...stages, "failed"].includes(b.state) ||
          !Number.isInteger(b.progress) ||
          b.progress < 0 ||
          b.progress > 100 ||
          !Number.isInteger(b.sequence) ||
          b.sequence < 1 ||
          b.sequence > 1000 ||
          typeof b.line !== "string" ||
          !safeLines.has(b.line) ||
          !/^[A-Z0-9_]{0,60}$/.test(b.failureCode || "")
        )
          throw Error("INVALID_PROGRESS");
        const latest = await this.db
          .prepare(
            "SELECT MAX(sequence) AS n FROM agent_update_logs WHERE job_id=?",
          )
          .bind(job.id)
          .first();
        if (b.sequence <= (latest.n || 0)) {
          reply(response, 200, { ok: true, duplicate: true });
          return true;
        }
        if (terminal.includes(job.state)) {
          reply(response, 200, { ok: true, closed: true });
          return true;
        }
        if (
          b.progress < job.progress ||
          (b.state !== "failed" &&
            stages.indexOf(b.state) < stages.indexOf(job.state))
        )
          throw Error("INVALID_TRANSITION");
        if (b.state === "succeeded" && b.progress !== 100)
          throw Error("INVALID_PROGRESS");
        const now = this.now();
        await this.db.batch([
          this.db
            .prepare(
              "INSERT INTO agent_update_logs(job_id,sequence,created_at,line) VALUES(?,?,?,?)",
            )
            .bind(job.id, b.sequence, now, b.line),
          this.db
            .prepare(
              "UPDATE agent_update_jobs SET state=?,progress=?,updated_at=?,started_at=COALESCE(started_at,?),finished_at=?,failure_code=? WHERE id=?",
            )
            .bind(
              b.state,
              b.progress,
              now,
              now,
              terminal.includes(b.state) ? now : null,
              b.failureCode || null,
              job.id,
            ),
        ]);
        reply(response, 200, { ok: true });
        return true;
      }
      reply(response, 405, { code: "METHOD_NOT_ALLOWED" });
    } catch (e) {
      const status =
        e.message === "UNAUTHORIZED"
          ? 401
          : e.message === "NOT_FOUND"
            ? 404
            : 400;
      reply(response, status, {
        code:
          status === 401
            ? "UNAUTHORIZED"
            : status === 404
              ? "NOT_FOUND"
              : "UPDATE_REQUEST_REJECTED",
      });
    }
    return true;
  }
  async browser(request, response, url, userId) {
    if (!url.pathname.startsWith("/api/agent-fleet")) return false;
    try {
      if (url.pathname === "/api/agent-fleet" && request.method === "GET") {
        await this.expire(userId);
        const resources = (
          await this.db
            .prepare(
              "SELECT id FROM resources WHERE user_id=? AND kind='server' ORDER BY name",
            )
            .bind(userId)
            .all()
        ).results;
        const nodes = await Promise.all(
          resources.map((r) => this.node(userId, r.id)),
        );
        const packages = (
          await this.db
            .prepare(
              "SELECT id,name,version,architecture,package_kind AS packageKind,size,sha256,candidate FROM agent_update_packages WHERE user_id=? ORDER BY created_at DESC LIMIT 100",
            )
            .bind(userId)
            .all()
        ).results;
        const jobs = (
          await this.db
            .prepare(
              "SELECT j.id,j.resource_id AS resourceId,j.state,j.progress,j.created_at AS createdAt,j.updated_at AS updatedAt,j.failure_code AS failureCode,p.version,r.name FROM agent_update_jobs j JOIN agent_update_packages p ON p.id=j.package_id JOIN resources r ON r.id=j.resource_id WHERE j.user_id=? ORDER BY j.created_at DESC LIMIT 200",
            )
            .bind(userId)
            .all()
        ).results;
        reply(response, 200, {
          publicKey: this.publicKey,
          nodes: nodes.map((n) => {
            const s = n.snapshot ? JSON.parse(n.snapshot) : null;
            const safe = { ...n };
            delete safe.snapshot;
            return {
              ...safe,
              os: s?.host.os || "unknown",
              installedVersion: n.installedVersion || s?.agentVersion || null,
              ready:
                s?.host.os === "linux" &&
                !!n.workerVersion &&
                this.now() - n.lastSeen <= 45000,
            };
          }),
          packages,
          jobs,
        });
        return true;
      }
      if (
        url.pathname === "/api/agent-fleet/packages" &&
        request.method === "POST"
      ) {
        const version = url.searchParams.get("version"),
          arch = url.searchParams.get("architecture");
        if (
          !versionPattern.test(version || "") ||
          !["amd64", "arm64"].includes(arch)
        )
          throw Error("INVALID_PACKAGE");
        const bytes = await readBody(request, 64 * 1024 * 1024);
        if (bytes.length < 8 || bytes.subarray(0, 8).toString() !== "!<arch>\n")
          throw Error("INVALID_PACKAGE");
        const digest = createHash("sha256").update(bytes).digest("hex");
        const name = `server-monitor-agent_${version}_linux_${arch}.deb`;
        const id = randomUUID();
        const file = join(this.directory, digest + ".deb");
        if (!existsSync(file))
          writeFileSync(file, bytes, { mode: 0o600, flag: "wx" });
        await this.db
          .prepare(
            "INSERT INTO agent_update_packages(id,user_id,name,version,architecture,package_kind,size,sha256,candidate,created_at) VALUES(?,?,?,?,?,'deb',?,?,1,?) ON CONFLICT(user_id,sha256) DO NOTHING",
          )
          .bind(
            id,
            userId,
            name,
            version,
            arch,
            bytes.length,
            digest,
            this.now(),
          )
          .run();
        reply(response, 201, { ok: true });
        return true;
      }
      if (
        url.pathname === "/api/agent-fleet/jobs" &&
        request.method === "POST"
      ) {
        const b = await boundedJSON(request);
        if (typeof b.resourceId !== "string" || typeof b.packageId !== "string")
          throw Error("INVALID_JOB");
        const id = await this.queue(userId, b.resourceId, b.packageId);
        reply(response, 201, { id });
        return true;
      }
      const log = url.pathname.match(
        /^\/api\/agent-fleet\/jobs\/([a-f0-9-]{36})\/logs$/,
      );
      if (log && request.method === "GET") {
        const job = await this.db
          .prepare("SELECT id FROM agent_update_jobs WHERE id=? AND user_id=?")
          .bind(log[1], userId)
          .first();
        if (!job) throw Error("NOT_FOUND");
        const after = Number(url.searchParams.get("after") || 0);
        if (!Number.isSafeInteger(after) || after < 0)
          throw Error("INVALID_CURSOR");
        const logs = (
          await this.db
            .prepare(
              "SELECT sequence,created_at AS createdAt,line FROM agent_update_logs WHERE job_id=? AND sequence>? ORDER BY sequence LIMIT 200",
            )
            .bind(job.id, after)
            .all()
        ).results;
        reply(response, 200, { logs });
        return true;
      }
      reply(response, 405, { error: "不支持的操作。" });
    } catch (e) {
      reply(response, e.message === "NOT_FOUND" ? 404 : 400, {
        error:
          {
            NODE_NOT_READY: "节点尚未准备好，请先完成 Linux 更新组件初始化。",
            INCOMPATIBLE_PACKAGE: "版本或架构不匹配，更新必须使用更高版本。",
            UPDATE_ALREADY_ACTIVE: "该节点已有更新任务。",
            BODY_TOO_LARGE: "安装包超过 64 MiB 限制。",
          }[e.message] || "更新请求未完成，请核对安装包与节点状态。",
      });
    }
    return true;
  }
}
