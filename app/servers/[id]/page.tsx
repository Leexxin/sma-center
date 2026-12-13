import { getPushSnapshot } from "@/db/push-snapshots";
import ConsoleShell from "@/components/console/shell";
import ServerMetrics from "@/components/console/server-metrics";
import { notFound } from "next/navigation";
import { requireOwner } from "@/app/auth";
import { getResource, recordUser } from "@/db/resources";
import { getConsoleContext } from "@/lib/console-context";
import DiscoveryDashboard from "./discovery-dashboard";

export const dynamic = "force-dynamic";

export default async function ServerDiscoveryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireOwner();
  const { id } = await params;
  await recordUser(user);
  const [server, context] = await Promise.all([
    getResource(user.userId, id),
    getConsoleContext(),
  ]);
  if (!server || server.kind !== "server" || (!server.agentUrl && !await getPushSnapshot(user.userId,id))) notFound();
  if (server.pushEnabled) return <ConsoleShell context={context} current="server" breadcrumb={server.name}><header className="ui-page-heading"><div><h1>{server.name}</h1><p>Agent 主动上报指标。此连接不执行远程服务发现。</p></div></header><section className="ui-panel"><ServerMetrics resourceId={server.id}/></section></ConsoleShell>;
  return <DiscoveryDashboard server={server} context={context} />;
}
