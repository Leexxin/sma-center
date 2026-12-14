import type { LiveSnapshot } from "@/lib/sma-metrics";
import { aggregateDiskIO, formatBytes } from "@/lib/resource-presentation";
export default function ServerSummary({
  snapshot,
  stale = false,
}: {
  snapshot?: Partial<LiveSnapshot> | null;
  stale?: boolean;
}) {
  const io = aggregateDiskIO(stale ? null : snapshot);
  const percent = (n?: number | null) =>
    !stale && n != null && Number.isFinite(n) ? `${n.toFixed(1)}%` : "—";
  const metrics = snapshot?.metrics;
  return (
    <dl className="resource-server-summary" aria-label="服务器资源概况">
      <div>
        <dt>CPU</dt>
        <dd>{percent(metrics?.cpuPercent)}</dd>
      </div>
      <div>
        <dt>内存</dt>
        <dd>{percent(metrics?.memoryPercent)}</dd>
      </div>
      <div>
        <dt>系统盘</dt>
        <dd>{percent(metrics?.systemDiskPercent)}</dd>
      </div>
      <div>
        <dt>磁盘读 / 写</dt>
        <dd className="resource-io">
          {io.read == null ? "—" : `${formatBytes(io.read)}/s`} /{" "}
          {io.write == null ? "—" : `${formatBytes(io.write)}/s`}
        </dd>
      </div>
    </dl>
  );
}
