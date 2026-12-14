export class Notifications {
  constructor(db, enrollment, now = Date.now) {
    Object.assign(this, { db, enrollment, now });
  }
  async list(userId) {
    const discoveries = (
      await this.db
        .prepare(
          "SELECT id,name,state,snapshot,last_seen,created_at,resource_id FROM agent_reports WHERE user_id=? ORDER BY created_at DESC LIMIT 500",
        )
        .bind(userId)
        .all()
    ).results;
    const updates = (
      await this.db
        .prepare(
          "SELECT j.id,j.state,j.progress,j.created_at,j.updated_at,r.name,p.version FROM agent_update_jobs j JOIN resources r ON r.id=j.resource_id JOIN agent_update_packages p ON p.id=j.package_id WHERE j.user_id=? ORDER BY j.created_at DESC LIMIT 500",
        )
        .bind(userId)
        .all()
    ).results;
    const states = (
      await this.db
        .prepare("SELECT * FROM notification_states WHERE user_id=?")
        .bind(userId)
        .all()
    ).results;
    return [
      ...discoveries.map((r) => {
        const s = JSON.parse(r.snapshot);
        return {
          id: "discovery:" + r.id,
          sourceId: r.id,
          type: "discovery",
          title: r.name,
          state: r.state === "accepted" && !r.resource_id ? "removed" : r.state,
          createdAt: r.created_at,
          lastSeen: r.last_seen,
          resourceId: r.resource_id,
          summary: [
            s.host.osName || s.host.os,
            s.host.architecture,
            s.agentVersion || "未知版本",
          ].join(" · "),
          stale: this.now() - r.last_seen > 90000,
        };
      }),
      ...updates.map((r) => ({
        id: "update:" + r.id,
        sourceId: r.id,
        type: "update",
        title: r.name,
        state: r.state,
        createdAt: r.created_at,
        lastSeen: r.updated_at,
        summary: `Agent ${r.version} · ${r.progress}%`,
      })),
    ]
      .map((r) => {
        const s = states.find((s) => s.notification_id === r.id);
        return {
          ...r,
          read: !!s?.read_at,
          archived: !!s?.archived_at,
          starred: !!s?.starred,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }
  async act(userId, body) {
    if (
      !Array.isArray(body.ids) ||
      !body.ids.length ||
      body.ids.length > 100 ||
      new Set(body.ids).size !== body.ids.length
    )
      throw Error("INVALID_ACTION");
    if (
      ![
        "read",
        "unread",
        "archive",
        "restore",
        "star",
        "unstar",
        "accept",
        "ignore",
        "reconsider",
      ].includes(body.action)
    )
      throw Error("INVALID_ACTION");
    const rows = await this.list(userId);
    if (body.ids.some((id) => !rows.some((r) => r.id === id)))
      throw Error("NOT_FOUND");
    if (["accept", "ignore", "reconsider"].includes(body.action)) {
      if (body.ids.length !== 1 || !body.ids[0].startsWith("discovery:"))
        throw Error("SINGLE_DISCOVERY_REQUIRED");
      await this.enrollment.decide(
        body.ids[0].slice(10),
        body.action,
        typeof body.boardId === "string" ? body.boardId : "",
      );
      return;
    }
    const field = {
      read: "read_at",
      unread: "read_at",
      archive: "archived_at",
      restore: "archived_at",
      star: "starred",
      unstar: "starred",
    }[body.action];
    const value = ["unread", "restore"].includes(body.action)
      ? null
      : body.action === "unstar"
        ? 0
        : body.action === "star"
          ? 1
          : this.now();
    await this.db.batch(
      body.ids.map((id) =>
        this.db
          .prepare(
            `INSERT INTO notification_states(user_id,notification_id,${field}) VALUES(?,?,?) ON CONFLICT(user_id,notification_id) DO UPDATE SET ${field}=excluded.${field}`,
          )
          .bind(userId, id, value),
      ),
    );
  }
  async handle(request, response, url, userId) {
    if (url.pathname !== "/api/notifications") return false;
    const reply = (status, body) => {
      response.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      response.end(JSON.stringify(body));
    };
    try {
      if (request.method === "GET")
        reply(200, { notifications: await this.list(userId) });
      else if (request.method === "PATCH") {
        let size = 0;
        const chunks = [];
        for await (const c of request) {
          size += c.length;
          if (size > 32768) throw Error("BODY_TOO_LARGE");
          chunks.push(c);
        }
        await this.act(userId, JSON.parse(Buffer.concat(chunks).toString()));
        reply(200, { ok: true });
      } else reply(405, { error: "不支持的操作。" });
    } catch (e) {
      reply(e.message === "NOT_FOUND" ? 404 : 400, {
        error: [
          "通知不存在。",
          "已接入的主机请从资源页管理。",
          "请等待主机重新上报后再添加。",
          "面板已满，请选择其他面板。",
        ].includes(e.message)
          ? e.message
          : "操作未完成，请刷新后重试。",
      });
    }
    return true;
  }
}
