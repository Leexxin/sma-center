"use client";
import { useEffect, useState } from "react";
import { Bell, Download, Star } from "lucide-react";
import type { ConsoleContext } from "@/lib/console-context";
import ConsoleShell from "./shell";
import { consoleRequest } from "./resource-manager";
type Notice = {
  id: string;
  sourceId: string;
  type: string;
  title: string;
  state: string;
  summary: string;
  createdAt: number;
  lastSeen: number;
  stale?: boolean;
  resourceId?: string;
  read: boolean;
  archived: boolean;
  starred: boolean;
};
const labels: Record<string, string> = {
  pending: "待确认",
  accepted: "已接入",
  ignored: "已忽略",
  removed: "资源已移除",
  queued: "排队中",
  preparing: "准备中",
  restoring: "服务恢复中",
  downloading: "下载中",
  verifying: "校验中",
  installing: "安装中",
  succeeded: "更新成功",
  failed: "更新失败",
  canceled: "已取消",
};
export default function NotificationsPage({
  context,
}: {
  context: ConsoleContext;
}) {
  const [rows, setRows] = useState<Notice[]>([]),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [view, setView] = useState("inbox"),
    [type, setType] = useState("all"),
    [state, setState] = useState("all"),
    [period, setPeriod] = useState("all"),
    [selected, setSelected] = useState<string[]>([]),
    [detail, setDetail] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [board, setBoard] = useState(context.boards[0]?.id || "");
  useEffect(() => {
    let active = true;
    const load = () =>
      consoleRequest<{ notifications: Notice[] }>("/api/notifications")
        .then((r) => {
          if (active) {
            setRows(r.notifications);
            setError("");
          }
        })
        .catch(() => {
          if (active) setError("通知读取失败，请重试。");
        });
    void load();
    const t = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);
  const visible = rows.filter(
    (r) =>
      (view === "archive" ? r.archived : !r.archived) &&
      (view !== "unread" || !r.read) &&
      (view !== "starred" || r.starred) &&
      (type === "all" || r.type === type) &&
      (state === "all" || r.state === state) &&
      (period === "all" ||
        Date.now() - r.createdAt < Number(period) * 86400000) &&
      `${r.title} ${r.summary}`.toLowerCase().includes(query.toLowerCase()),
  );
  const current = rows.find((r) => r.id === detail);
  async function action(action: string, ids = selected) {
    if (!ids.length) return;
    setBusy(true);
    try {
      await consoleRequest("/api/notifications", "PATCH", {
        action,
        ids,
        boardId: board,
      });
      const r = await consoleRequest<{ notifications: Notice[] }>(
        "/api/notifications",
      );
      setRows(r.notifications);
      setSelected([]);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ConsoleShell context={context} current="notifications" breadcrumb="通知">
      <header className="ui-page-heading">
        <div>
          <h1>通知</h1>
          <p>
            发现、接入与更新任务集中处理 ·{" "}
            {rows.filter((r) => !r.read && !r.archived).length} 条未读
          </p>
        </div>
        <button
          disabled={busy || !visible.some((r) => !r.read)}
          onClick={() =>
            void action(
              "read",
              visible
                .filter((r) => !r.read)
                .map((r) => r.id)
                .slice(0, 100),
            )
          }
        >
          当前列表标为已读
        </button>
      </header>
      <div className="ui-tabs" role="group" aria-label="通知视图">
        {[
          ["inbox", "收件箱"],
          ["unread", "未读"],
          ["starred", "已加星"],
          ["archive", "归档"],
        ].map(([v, l]) => (
          <button
            key={v}
            aria-pressed={view === v}
            onClick={() => {
              setView(v);
              setSelected([]);
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <section className="ui-panel">
        <div className="notification-filters">
          <input
            aria-label="搜索通知"
            placeholder="搜索主机、系统或版本"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="通知类型"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="all">所有类型</option>
            <option value="discovery">服务器发现</option>
            <option value="update">Agent 更新</option>
          </select>
          <select
            aria-label="处理状态"
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="all">所有状态</option>
            {Object.entries(labels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select
            aria-label="通知时间"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="all">所有时间</option>
            <option value="1">最近一天</option>
            <option value="7">最近七天</option>
            <option value="30">最近三十天</option>
          </select>
        </div>
        {error && (
          <p role="alert" className="ui-warning">
            {error}
          </p>
        )}
        <div className="ui-toolbar">
          <label>
            <input
              type="checkbox"
              aria-label="选择当前通知"
              checked={
                visible.length > 0 &&
                visible.slice(0, 100).every((r) => selected.includes(r.id))
              }
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? visible.slice(0, 100).map((r) => r.id)
                    : [],
                )
              }
            />{" "}
            选择
          </label>
          <span>
            {selected.length
              ? `已选 ${selected.length} 条`
              : `${visible.length} 条通知`}
          </span>
          {selected.length > 0 && (
            <>
              <button disabled={busy} onClick={() => void action("read")}>
                已读
              </button>
              <button disabled={busy} onClick={() => void action("unread")}>
                未读
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  void action(view === "archive" ? "restore" : "archive")
                }
              >
                {view === "archive" ? "移回收件箱" : "归档"}
              </button>
            </>
          )}
        </div>
        <div className="notification-layout">
          <div className="notification-list">
            {visible.map((r) => (
              <article
                key={r.id}
                className={`notification-row ${r.read ? "" : "is-unread"}`}
              >
                <input
                  aria-label={`选择 ${r.title}`}
                  type="checkbox"
                  checked={selected.includes(r.id)}
                  onChange={(e) =>
                    setSelected((ids) =>
                      e.target.checked
                        ? [...ids, r.id].slice(0, 100)
                        : ids.filter((id) => id !== r.id),
                    )
                  }
                />
                <span className="notification-type">
                  {r.type === "discovery" ? (
                    <Bell size={18} />
                  ) : (
                    <Download size={18} />
                  )}
                </span>
                <button
                  className="notification-open"
                  onClick={() => {
                    setDetail(r.id);
                    if (!r.read) void action("read", [r.id]);
                  }}
                >
                  <strong>{r.title}</strong>
                  <span>{r.summary}</span>
                  <small>
                    {labels[r.state] || r.state} ·{" "}
                    {new Date(r.createdAt).toLocaleString("zh-CN")}
                  </small>
                </button>
                <button
                  aria-label={`${r.starred ? "取消加星" : "加星"} ${r.title}`}
                  disabled={busy}
                  onClick={() =>
                    void action(r.starred ? "unstar" : "star", [r.id])
                  }
                >
                  <Star size={16} fill={r.starred ? "currentColor" : "none"} />
                </button>
              </article>
            ))}
            {!visible.length && (
              <p className="ws-empty">没有符合筛选条件的通知</p>
            )}
          </div>
          {current && (
            <aside className="notification-detail">
              <div className="ui-toolbar">
                <h2>{current.title}</h2>
                <button
                  aria-label="关闭通知详情"
                  onClick={() => setDetail(null)}
                >
                  ×
                </button>
              </div>
              <p>{current.summary}</p>
              <dl>
                <dt>类型 / 状态</dt>
                <dd>
                  {current.type === "discovery" ? "服务器发现" : "Agent 更新"} ·{" "}
                  {labels[current.state] || current.state}
                </dd>
                <dt>最近活动</dt>
                <dd>{new Date(current.lastSeen).toLocaleString("zh-CN")}</dd>
              </dl>
              {current.type === "discovery" && (
                <>
                  {current.state === "pending" ? (
                    <>
                      <p>
                        {current.stale
                          ? "等待新的主机上报后才能接入。"
                          : "确认添加后才生成资源与总览卡片。"}
                      </p>
                      <label>
                        添加到面板
                        <select
                          value={board}
                          onChange={(e) => setBoard(e.target.value)}
                        >
                          {context.boards.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="ui-toolbar">
                        <button
                          className="ws-primary"
                          disabled={busy || current.stale}
                          value="accept"
                          onClick={() => void action("accept", [current.id])}
                        >
                          添加资源和卡片
                        </button>
                        <button
                          disabled={busy}
                          value="ignore"
                          onClick={() => void action("ignore", [current.id])}
                        >
                          忽略
                        </button>
                      </div>
                    </>
                  ) : current.state === "ignored" ||
                    current.state === "removed" ? (
                    <button
                      disabled={busy}
                      value="reconsider"
                      onClick={() => void action("reconsider", [current.id])}
                    >
                      重新考虑
                    </button>
                  ) : (
                    <a href={`/servers/${current.resourceId}`}>
                      查看主机详情 →
                    </a>
                  )}
                </>
              )}
              <button
                disabled={busy}
                onClick={() =>
                  void action(current.archived ? "restore" : "archive", [
                    current.id,
                  ])
                }
              >
                {current.archived ? "移回收件箱" : "归档通知"}
              </button>
            </aside>
          )}
        </div>
      </section>
    </ConsoleShell>
  );
}
