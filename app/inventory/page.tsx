import { getConsoleContext } from "@/lib/console-context";
import InventoryPage from "@/components/console/inventory-page";
export const dynamic="force-dynamic";
export default async function Inventory(){return <InventoryPage context={await getConsoleContext()}/>;}
