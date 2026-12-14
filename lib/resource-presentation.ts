import type { LiveSnapshot } from "./sma-metrics.ts";

export type TagResource = {
  kind: string;
  autoTags?: string[];
  url?: string;
  category?: string;
  managedSource?: string;
  database?: { service: string };
};
/** Shared taxonomy for every resource surface; tags never depend on enrollment mode. */
export function resourceTags(
  resource: TagResource,
  snapshot?: Partial<LiveSnapshot> | null,
): string[] {
  const tags = new Set<string>([
    resource.kind === "tool" ? "site" : resource.kind,
    ...(!snapshot?.host ? resource.autoTags || [] : []),
  ]);
  if ((resource.kind === "site" || resource.kind === "tool") && resource.url) {
    try {
      tags.add(new URL(resource.url).protocol.slice(0, -1));
    } catch {
      /* Legacy entries may not be web URLs. */
    }
  }
  if (resource.managedSource === "oidc") tags.add("SSO");
  if (resource.database?.service)
    tags.add(resource.database.service.toLowerCase());
  if (resource.kind === "server" && snapshot?.host) {
    const host = snapshot.host;
    if (host.os && host.os !== "未知") tags.add(host.os.toLowerCase());
    const system = `${host.osName || ""} ${host.osVersion || ""}`.toLowerCase();
    for (const [pattern, tag] of [
      [/ubuntu/, "ubuntu"],
      [/debian/, "debian"],
      [/centos/, "centos"],
      [/rocky/, "rocky"],
      [/almalinux/, "almalinux"],
      [/alpine/, "alpine"],
      [/istore|openwrt/, "openwrt"],
      [/windows/, "windows"],
    ] as const)
      if (pattern.test(system)) tags.add(tag);
    if (host.architecture && host.architecture !== "未知")
      tags.add(host.architecture.toLowerCase());
  }
  return [...tags];
}
export function formatBytes(value?: number | null): string {
  if (value == null || !Number.isFinite(value) || value < 0) return "—";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  const index = Math.min(
    4,
    Math.max(0, Math.floor(Math.log(Math.max(value, 1)) / Math.log(1024))),
  );
  return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}
export function formatUptime(value?: number | null): string {
  if (value == null || !Number.isFinite(value) || value < 0) return "—";
  const days = Math.floor(value / 86400),
    hours = Math.floor((value % 86400) / 3600),
    minutes = Math.floor((value % 3600) / 60);
  return days ? `${days} 天 ${hours} 小时` : `${hours} 小时 ${minutes} 分钟`;
}
/** Unknown counters stay unknown. An empty array is not zero I/O. */
export function aggregateDiskIO(snapshot?: Partial<LiveSnapshot> | null): {
  read: number | null;
  write: number | null;
} {
  const disks = snapshot?.metrics?.diskRates || [];
  const sum = (key: "readBytesPerS" | "writeBytesPerS") => {
    const values = disks
      .map((d) => d[key])
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n));
    return values.length ? values.reduce((a, b) => a + b, 0) : null;
  };
  return { read: sum("readBytesPerS"), write: sum("writeBytesPerS") };
}
