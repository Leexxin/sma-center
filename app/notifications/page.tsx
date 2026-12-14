import { getConsoleContext } from "@/lib/console-context";
import NotificationsPage from "@/components/console/notifications-page";
export const dynamic = "force-dynamic";
export default async function Page() {
  return <NotificationsPage context={await getConsoleContext()} />;
}
