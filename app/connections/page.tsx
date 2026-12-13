import { requireOwner } from "@/app/auth";
import { getConsoleContext } from "@/lib/console-context";
import { listResources } from "@/db/resources";
import ConnectionsPage from "@/components/console/connections-page";
export const dynamic = "force-dynamic";
export default async function Connections() {
  const owner = await requireOwner();
  return <ConnectionsPage context={await getConsoleContext()} initialResources={await listResources(owner.userId)}/>;
}
