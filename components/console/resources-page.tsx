"use client";
import { resourceTags } from "@/lib/resource-presentation";
import ResourceTags from "./resource-tags";
import ServerSummary from "./server-summary";
import type { LiveSnapshot } from "@/lib/sma-metrics";
import { resourceOpenUrl } from "@/lib/resource-address";
import SiteIcon from "@/components/console/site-icon";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConsoleShell from "./shell";
import {
  ResourceEditor,
  resourceKinds,
  consoleRequest,
} from "./resource-manager";
import type { ConsoleContext } from "@/lib/console-context";
import type { Resource } from "@/db/resources";
import CollectionStatus from "./collection-status";
import { reportedStatus } from "@/lib/resource-status";
type Sample = {
  resourceId: string;
  quality: string;
  timestamp: number;
  payload?: LiveSnapshot;
};

export default function ResourcesPage({
  context,
  initialResources,
  initialKind = "all",
}: {
  initialKind?: string;
  context: ConsoleContext;
  initialResources: Resource[];
}) {
  const [resources, setResources] = useState(initialResources),
    [kind, setKind] = useState(initialKind),
    [category, setCategory] = useState("all"),
    [tag, setTag] = useState("all"),
    [query, setQuery] = useState(""),
    [editor, setEditor] = useState<Resource | null | undefined>(undefined),
    [samples, setSamples] = useState<Sample[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = () =>
      consoleRequest<{ samples: typeof samples }>("/api/observability")
        .then((r) => {
          if (active) {
            setSamples(r.samples);
            setError("");
          }
        })
        .catch(() => {
          if (active) setError("状态上报暂时无法读取。");
        });
    void load();
    const t = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);
  const inKind = useMemo(
    () => resources.filter((r) => kind === "all" || r.kind === kind),
    [resources, kind],
  );
  const categories = Array.from(new Set(inKind.map((r) => r.category))).sort(
    (a, b) => a.localeCompare(b, "zh-CN"),
  );
  const visible = inKind.filter(
    (r) =>
      (category === "all" || r.category === category) &&
      (tag === "all" || resourceTags(r, samples.find(s => s.resourceId === r.id)?.payload).includes(tag)) &&
      (!query ||
        [r.name, r.category, r.description, r.kind === "server" ? "" : r.url, ...resourceTags(r, samples.find(s => s.resourceId === r.id)?.payload)]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  return (
    <ConsoleShell
      context={{ ...context, resourceCount: resources.length }}
      current="resources"
      breadcrumb="资源"
    >
      <header className="ui-page-heading">
        <div>
          <h1>资源</h1>
          <p>{resources.length} 项资源 · 站点统一管理应用入口</p>
        </div>
        <button className="ws-primary" onClick={() => setEditor(null)}>
          添加资源
        </button>
      </header>
      <section className="ui-panel resources-panel">
        <div className="ui-toolbar">
          <input
            aria-label="搜索资源"
            placeholder="搜索名称、分类或自动标签"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select aria-label="自动标签" value={tag} onChange={e=>setTag(e.target.value)}><option value="all">所有标签</option>{[...new Set(resources.flatMap(r=>resourceTags(r,samples.find(s=>s.resourceId===r.id)?.payload)))].sort().map(t=><option key={t} value={t}>{t}</option>)}</select>
        </div>
        <div className="ui-tabs" role="group" aria-label="资源类型">
          {[
            ["all", "全部"],
            ...Object.entries(resourceKinds).map(([k, m]) => [k, m.label]),
          ].map(([k, name]) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setCategory("all");
              }}
            >
              {name}
              <small>
                {resources.filter((r) => k === "all" || r.kind === k).length}
              </small>
            </button>
          ))}
        </div>
        <div className="ui-category-tabs" role="group" aria-label="资源分类">
          <button
            aria-pressed={category === "all"}
            onClick={() => setCategory("all")}
          >
            所有分类
          </button>
          {categories.map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {c} <small>{inKind.filter((r) => r.category === c).length}</small>
            </button>
          ))}
        </div>
        {error && <p className="ui-warning">{error}</p>}
        <div className="resources-grid">
          {visible.map((r) => {
            const Icon = resourceKinds[r.kind].icon;
            const status = reportedStatus(
              r,
              samples.find((s) => s.resourceId === r.id),
            );
            return (
              <article key={r.id} className="resource-tile">
                <div className="card-type-title">
                  <span className="ws-cardicon">
                    {r.kind === "site" ? <SiteIcon icon={r.siteIcon} url={r.url} iconSource={r.siteIconSource} /> : <Icon size={18} />}
                  </span>
                  <div>
                    <h3>{r.name}</h3>
                    <small>
                      {resourceKinds[r.kind].label} · {r.category}
                    </small>
                  </div>
                </div>
                <ResourceTags resource={r} snapshot={samples.find(s => s.resourceId === r.id)?.payload} />
                <p>{r.description || (r.kind === "server" ? "服务器资源" : r.url)}</p>
                {r.kind === "server" && <ServerSummary snapshot={samples.find(s => s.resourceId === r.id)?.payload} stale={status.label === "上报已过期" || status.label === "上报连接失败"} />}
                {r.kind === "database" && r.database && <dl className="database-summary"><div><dt>连接</dt><dd>{r.database.host}:{r.database.port}</dd></div><div><dt>用户</dt><dd>{r.database.username || "—"}</dd></div><div><dt>默认库 / DB</dt><dd>{r.database.database || "—"}</dd></div><div><dt>用途</dt><dd>{r.database.purpose || "—"}</dd></div><div><dt>密码</dt><dd>{r.credentialConfigured?"已配置":"未配置"}</dd></div></dl>}
                {r.kind !== "site" && <CollectionStatus
                  className={`resource-report ${error ? "warning" : status.tone}`}
                  tone={error ? "warning" : status.tone}
                  label={error ? "上报状态读取失败" : status.label}
                  errors={samples.find((s) => s.resourceId === r.id)?.payload?.errors}
                />}
                <div className="ui-toolbar">
                  <button
                    aria-label={`编辑 ${r.name}`}
                    onClick={() => setEditor(r)}
                  >
                    编辑
                  </button>
                  <Link href={`/?resource=${encodeURIComponent(r.id)}`}>
                    加入总览
                  </Link>
                  {r.kind === "server" && (r.agentUrl || r.pushEnabled) && (
                    <Link href={`/servers/${r.id}`}>主机详情</Link>
                  )}
                  {resourceOpenUrl(r) && <a href={resourceOpenUrl(r)} target="_blank" rel="noreferrer">打开 ↗</a>}
                </div>
              </article>
            );
          })}
        </div>
        {!visible.length && <p className="ws-empty">没有匹配的资源</p>}
      </section>
      {editor !== undefined && (
        <ResourceEditor
          key={editor?.id || "new"}
          resource={editor}
          preferences={context.preferences}
          boards={context.boards}
          categories={categories}
          onClose={() => setEditor(undefined)}
          onSaved={(r) =>
            setResources((rs) =>
              rs.some((v) => v.id === r.id)
                ? rs.map((v) => (v.id === r.id ? r : v))
                : [r, ...rs],
            )
          }
          onDeleted={(id) =>
            setResources((rs) => rs.filter((r) => r.id !== id))
          }
        />
      )}
    </ConsoleShell>
  );
}
