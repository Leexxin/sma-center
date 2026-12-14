"use client";
import { useEffect, useState } from "react";
import type { LiveSnapshot } from "@/lib/sma-metrics";
import { formatBytes, formatUptime } from "@/lib/resource-presentation";
import ResourceTags from "./resource-tags";
import ServerSummary from "./server-summary";
import { consoleRequest } from "./resource-manager";
export default function ServerMetrics({ resourceId }: { resourceId: string }) {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = () =>
      consoleRequest<LiveSnapshot>(`/api/resources/${resourceId}/snapshot`)
        .then((s) => {
          if (active) {
            setSnapshot(s);
            setError("");
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    void load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [resourceId]);
  if (!snapshot)
    return (
      <p
        className={error ? "ui-warning" : "ws-empty"}
        role={error ? "alert" : "status"}
      >
        {error || "正在读取 Agent…"}
      </p>
    );
  const facts = [
    ["主机名", snapshot.hostname],
    ["操作系统", snapshot.host.osName || snapshot.host.os],
    ["系统版本", snapshot.host.osVersion || "未上报"],
    ["架构", snapshot.host.architecture],
    [
      "Agent / 协议",
      `${snapshot.agentVersion || "未知"} / ${snapshot.schemaVersion}`,
    ],
    ["运行时间", formatUptime(snapshot.uptimeSeconds)],
    ["逻辑 CPU", snapshot.cpu?.logicalCount ?? "未上报"],
    ["物理内存", formatBytes(snapshot.memory?.totalBytes)],
    ["可用内存", formatBytes(snapshot.memory?.availableBytes)],
    ["交换空间", formatBytes(snapshot.memory?.swapTotalBytes)],
    ["文件系统", snapshot.filesystems.length],
    ["采样时间", new Date(snapshot.timestamp).toLocaleString("zh-CN")],
  ];
  return (
    <section className="ui-server-metrics">
      {error && (
        <p className="ui-warning" role="alert">
          {error} · 下方保留上次采样，当前指标已标记不可用。
        </p>
      )}
      <ResourceTags resource={{ kind: "server" }} snapshot={snapshot} />
      <ServerSummary snapshot={snapshot} stale={!!error} />
      <dl className="server-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {snapshot.errors.length > 0 && (
        <div className="ui-warning">
          <strong>部分采集异常</strong>
          {snapshot.errors.map((e, i) => (
            <p key={i}>
              {e.collector} · {e.code}
            </p>
          ))}
        </div>
      )}
      {snapshot.host.unsupportedMetrics.length > 0 && (
        <p className="ui-muted">
          平台不支持：{snapshot.host.unsupportedMetrics.join("、")}
        </p>
      )}
      <details open>
        <summary>文件系统</summary>
        <div className="server-data-table">
          <table>
            <thead>
              <tr>
                <th>挂载点</th>
                <th>设备</th>
                <th>类型</th>
                <th>可用 / 总量</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.filesystems.map((f, i) => (
                <tr key={i}>
                  <td>{f.mountpoint}</td>
                  <td>{f.device || "—"}</td>
                  <td>{f.filesystemType || "—"}</td>
                  <td>
                    {formatBytes(f.availableBytes)} / {formatBytes(f.sizeBytes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!snapshot.filesystems.length && (
          <p className="ui-muted">未上报文件系统</p>
        )}
      </details>
      <details open>
        <summary>磁盘 I/O</summary>
        <div className="server-data-table">
          <table>
            <thead>
              <tr>
                <th>设备</th>
                <th>读吞吐</th>
                <th>写吞吐</th>
                <th>读 IOPS</th>
                <th>写 IOPS</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.metrics.diskRates.map((d) => (
                <tr key={d.device}>
                  <td>{d.device}</td>
                  <td>
                    {d.readBytesPerS == null
                      ? "—"
                      : `${formatBytes(d.readBytesPerS)}/s`}
                  </td>
                  <td>
                    {d.writeBytesPerS == null
                      ? "—"
                      : `${formatBytes(d.writeBytesPerS)}/s`}
                  </td>
                  <td>{d.readIOPS?.toFixed(1) ?? "—"}</td>
                  <td>{d.writeIOPS?.toFixed(1) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!snapshot.metrics.diskRates.length && (
          <p className="ui-muted">等待连续采样以计算速率</p>
        )}
      </details>
      <details>
        <summary>网络接口</summary>
        <div className="server-data-table">
          <table>
            <thead>
              <tr>
                <th>接口</th>
                <th>链路</th>
                <th>MAC</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.host.interfaces?.map((n) => (
                <tr key={n.name}>
                  <td>{n.name}</td>
                  <td>{n.up ? "已启用" : "已停用"}</td>
                  <td>{n.mac || "未上报"}</td>
                  <td>{n.addresses.join("、") || "未上报"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!snapshot.host.interfaces?.length && (
          <p className="ui-muted">当前 Agent 未上报网卡资料</p>
        )}
      </details>
    </section>
  );
}
