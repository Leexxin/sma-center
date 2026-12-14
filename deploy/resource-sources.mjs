import { randomUUID } from "node:crypto";
// Only validated public client fields enter the resource inventory. Client secrets stay in OIDC.
export async function syncApplicationSites(
  db,
  userId,
  clients,
  now = Date.now(),
) {
  const existing = (
    await db
      .prepare(
        "SELECT * FROM resource_sources WHERE user_id=? AND source_kind='oidc'",
      )
      .bind(userId)
      .all()
  ).results;
  const operations = [];
  for (const source of existing)
    if (!clients.some((c) => c.client_id === source.source_id) && source.active)
      operations.push(
        db
          .prepare(
            "UPDATE resource_sources SET active=0 WHERE user_id=? AND source_kind='oidc' AND source_id=?",
          )
          .bind(userId, source.source_id),
      );
  for (const client of clients) {
    const source = existing.find((s) => s.source_id === client.client_id);
    if (source?.hidden) continue;
    let id = source?.resource_id;
    if (!id) {
      const match = await db
        .prepare(
          "SELECT id FROM resources WHERE user_id=? AND kind='site' AND url=? AND NOT EXISTS(SELECT 1 FROM resource_sources s WHERE s.resource_id=resources.id) ORDER BY created_at LIMIT 1",
        )
        .bind(userId, client.entry_url)
        .first();
      id = match?.id || randomUUID();
      if (!match)
        operations.push(
          db
            .prepare(
              "INSERT INTO resources (id,user_id,kind,name,url,description,category,status,note,pinned,cpu_usage,temperature,memory_usage,disk_usage,agent_url,created_at,updated_at) VALUES (?,?,'site',?,?,'统一登录应用入口','站点','unknown','',0,0,0,0,0,'',?,?)",
            )
            .bind(id, userId, client.name, client.entry_url, now, now),
        );
      operations.push(
        db
          .prepare(
            "INSERT INTO resource_sources(user_id,source_kind,source_id,resource_id,active,hidden) VALUES (?,'oidc',?,?,1,0) ON CONFLICT(user_id,source_kind,source_id) DO UPDATE SET resource_id=excluded.resource_id,active=1",
          )
          .bind(userId, client.client_id, id),
      );
    } else {
      operations.push(
        db
          .prepare(
            "UPDATE resources SET url=?,updated_at=? WHERE user_id=? AND id=? AND url<>?",
          )
          .bind(client.entry_url, now, userId, id, client.entry_url),
      );
      if (!source.active)
        operations.push(
          db
            .prepare(
              "UPDATE resource_sources SET active=1 WHERE user_id=? AND source_kind='oidc' AND source_id=?",
            )
            .bind(userId, client.client_id),
        );
    }
  }
  if (operations.length) await db.batch(operations);
}
