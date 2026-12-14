"use client";
import { useEffect, useRef, useState } from "react";
import { consoleRequest } from "./resource-manager";
type Node = {
  id: string;
  name: string;
  os: string;
  installedVersion: string | null;
  architecture: string | null;
  ready: boolean;
  workerVersion: string | null;
};
type Package = {
  id: string;
  name: string;
  version: string;
  architecture: string;
  candidate: boolean;
};
type Job = {
  id: string;
  resourceId: string;
  name: string;
  version: string;
  state: string;
  progress: number;
  failureCode: string | null;
  updatedAt: number;
};
type Line = { sequence: number; createdAt: number; line: string };
type Fleet = {
  nodes: Node[];
  packages: Package[];
  jobs: Job[];
  publicKey: string;
};
const states: Record<string, string> = {
  queued: "等待节点",
  preparing: "准备",
  downloading: "下载",
  verifying: "校验",
  installing: "安装",
  restoring: "恢复与健康检查",
  succeeded: "成功",
  failed: "失败",
  canceled: "取消",
};
export default function AgentFleet() {
  const [fleet, setFleet] = useState<Fleet | null>(null),
    [error, setError] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [packageId, setPackage] = useState(""),
    [busy, setBusy] = useState(false),
    [jobId, setJob] = useState<string | null>(null),
    [lines, setLines] = useState<Line[]>([]),
    [follow, setFollow] = useState(true),
    [version, setVersion] = useState(""),
    [architecture, setArch] = useState("amd64"),
    [file, setFile] = useState<File | null>(null);
  const logRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let active = true;
    const load = () =>
      consoleRequest<Fleet>("/api/agent-fleet")
        .then((r) => {
          if (active) {
            setFleet(r);
            setError("");
          }
        })
        .catch(() => {
          if (active) setError("节点更新状态读取失败。");
        });
    void load();
    const t = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (!jobId) return;
    let active = true,
      cursor = 0;
    const load = () =>
      consoleRequest<{ logs: Line[] }>(
        `/api/agent-fleet/jobs/${jobId}/logs?after=${cursor}`,
      )
        .then((r) => {
          if (active && r.logs.length) {
            cursor = r.logs[r.logs.length - 1].sequence;
            setLines((old) => [...old, ...r.logs].slice(-1000));
          }
        })
        .catch(() => {
          if (active) setError("更新日志读取失败。");
        });
    void load();
    const t = setInterval(load, 2000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [jobId]);
  useEffect(() => {
    if (follow && logRef.current)
      logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [lines, follow]);
  async function upload() {
    if (!file) return;
    setBusy(true);
    try {
      const r = await fetch(
        `/api/agent-fleet/packages?version=${encodeURIComponent(version)}&architecture=${architecture}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
        },
      );
      if (!r.ok)
        throw Error(
          ((await r.json()) as { error?: string }).error || "上传失败",
        );
      setFleet(await consoleRequest<Fleet>("/api/agent-fleet"));
      setError("");
      setFile(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "上传失败");
    } finally {
      setBusy(false);
    }
  }
  async function start() {
    if (!selected.length || !packageId) return;
    setBusy(true);
    const completed: string[] = [];
    try {
      for (const resourceId of selected) {
        const r = await consoleRequest<{ id: string }>(
          "/api/agent-fleet/jobs",
          "POST",
          { resourceId, packageId },
        );
        completed.push(resourceId);
        setLines([]);
        setJob(r.id);
      }
      setError("");
    } catch (e) {
      setError(
        `${e instanceof Error ? e.message : "任务创建失败"}${completed.length ? ` 已为 ${completed.length} 个节点创建任务。` : ""}`,
      );
    } finally {
      setSelected((old) => old.filter((id) => !completed.includes(id)));
      setFleet(await consoleRequest<Fleet>("/api/agent-fleet"));
      setBusy(false);
    }
  }
  const pkg = fleet?.packages.find((p) => p.id === packageId),
    job = fleet?.jobs.find((j) => j.id === jobId);
  return (
    <section className="agent-fleet ui-panel" aria-label="节点在线更新">
      <header className="ui-page-heading">
        <div>
          <h2>节点在线更新</h2>
          <p>
            选择 Linux 节点下发更新，按节点查看进度与实时日志。本轮 Windows
            Agent 保持现有版本。
          </p>
        </div>
      </header>
      {error && (
        <p role="alert" className="ui-warning">
          {error}
        </p>
      )}
      <details>
        <summary>上传 Linux 候选包</summary>
        <p className="ui-muted">
          支持 systemd 的 Debian / Ubuntu
          DEB；安装包经哈希校验并由中心签名下发，不会发布到正式版本通道。
        </p>
        <div className="ui-toolbar">
          <input
            aria-label="Linux DEB 安装包"
            type="file"
            accept=".deb"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setFile(f);
              const m = f?.name.match(
                /^server-monitor-agent_(.+)_linux_(amd64|arm64)\.deb$/,
              );
              if (m) {
                setVersion(m[1]);
                setArch(m[2]);
              }
            }}
          />
          <input
            aria-label="候选版本"
            placeholder="例如 0.2.12"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
          />
          <select
            aria-label="安装包架构"
            value={architecture}
            onChange={(e) => setArch(e.target.value)}
          >
            <option>amd64</option>
            <option>arm64</option>
          </select>
          <button
            disabled={busy || !file || !version || file.size > 64 * 1024 * 1024}
            onClick={() => void upload()}
          >
            上传并登记
          </button>
        </div>
      </details>
      <div className="ui-toolbar fleet-actions">
        <label>
          目标安装包{" "}
          <select
            aria-label="目标安装包"
            value={packageId}
            onChange={(e) => setPackage(e.target.value)}
          >
            <option value="">选择已登记版本</option>
            {fleet?.packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.version} · {p.architecture} · 内部候选
              </option>
            ))}
          </select>
        </label>
        <button
          className="ws-primary"
          disabled={busy || !selected.length || !pkg}
          onClick={() => void start()}
        >
          更新所选 {selected.length || ""} 个节点
        </button>
      </div>
      <div className="server-data-table">
        <table>
          <thead>
            <tr>
              <th>选择</th>
              <th>节点</th>
              <th>当前版本</th>
              <th>更新能力</th>
              <th>任务进度</th>
              <th>日志</th>
            </tr>
          </thead>
          <tbody>
            {fleet?.nodes.map((n) => {
              const latest = fleet.jobs.find((j) => j.resourceId === n.id);
              const active =
                latest &&
                !["succeeded", "failed", "canceled"].includes(latest.state);
              return (
                <tr key={n.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`更新 ${n.name}`}
                      disabled={
                        !n.ready ||
                        !!active ||
                        (!!pkg && n.architecture !== pkg.architecture)
                      }
                      checked={selected.includes(n.id)}
                      onChange={(e) =>
                        setSelected((ids) =>
                          e.target.checked
                            ? [...ids, n.id]
                            : ids.filter((id) => id !== n.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <a href={`/servers/${n.id}`}>{n.name}</a>
                    <small className="fleet-node-os">
                      {n.os} · {n.architecture || "架构未上报"}
                    </small>
                  </td>
                  <td>{n.installedVersion || "未知"}</td>
                  <td>
                    {n.os === "windows"
                      ? "本轮不更新"
                      : n.ready
                        ? "已就绪"
                        : n.workerVersion
                          ? "节点暂未响应"
                          : "需初始化更新组件"}
                  </td>
                  <td>
                    {latest ? (
                      <div className="fleet-progress">
                        <span>
                          {states[latest.state] || latest.state} ·{" "}
                          {latest.progress}% → {latest.version}
                        </span>
                        <progress max={100} value={latest.progress} />
                        {latest.failureCode && (
                          <small>{latest.failureCode}</small>
                        )}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {latest && (
                      <button
                        onClick={() => {
                          setLines([]);
                          setJob(latest.id);
                        }}
                      >
                        查看日志
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {fleet && !fleet.nodes.length && (
        <p className="ws-empty">还没有服务器资源</p>
      )}
      {job && (
        <div className="fleet-log-panel">
          <div className="ui-toolbar">
            <h3>
              {job.name} → {job.version}
            </h3>
            <span>
              {states[job.state] || job.state} · {job.progress}%
            </span>
            <label>
              <input
                type="checkbox"
                checked={follow}
                onChange={(e) => setFollow(e.target.checked)}
              />{" "}
              自动滚动
            </label>
            <button onClick={() => setJob(null)}>关闭日志</button>
          </div>
          <pre
            ref={logRef}
            className="fleet-log"
            role="log"
            aria-label="节点更新日志"
            aria-live="polite"
          >
            {lines.length
              ? lines
                  .map(
                    (l) =>
                      `[${new Date(l.createdAt).toLocaleTimeString("zh-CN")}] ${l.line}`,
                  )
                  .join("\n")
              : "等待节点回传日志…"}
          </pre>
        </div>
      )}
      <details>
        <summary>首次初始化更新组件</summary>
        <p>
          通过原有可信运维入口安装包含更新组件的 Linux 包，并核对中心公钥与节点
          ID 后，以管理员初始化一次。未初始化节点无法执行更新。
        </p>
        <code className="fleet-key">
          Ed25519 公钥：{fleet?.publicKey || "正在读取…"}
        </code>
        <p className="ui-muted">
          完整步骤见 Agent 文档 managed-linux-updates.md。Windows
          不提供本轮初始化入口。
        </p>
      </details>
    </section>
  );
}
