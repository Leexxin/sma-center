import { getOwner } from "@/app/auth";
import { getRawDb } from "@/db/index";
export const dynamic = "force-dynamic";
export async function GET() {
  const owner = await getOwner();
  if (!owner) return Response.json({error:"请先登录。"},{status:401});
  const db=getRawDb();
  try {
    const last=await db.prepare("SELECT id,completed_at,summary FROM inventory_reconcile_runs WHERE user_id=? ORDER BY completed_at DESC,id DESC LIMIT 1").bind(owner.userId).first<{id:string;completed_at:number;summary:string}>();
    const changes=await db.prepare("SELECT resource_id,kind,created_at FROM inventory_reconcile_changes WHERE user_id=? ORDER BY created_at DESC LIMIT 30").bind(owner.userId).all();
    return Response.json({run:last?{id:last.id,completedAt:last.completed_at,...JSON.parse(last.summary)}:null,changes:changes.results},{headers:{"Cache-Control":"no-store"}});
  } catch { return Response.json({error:"对账数据暂时无法读取。"},{status:503}); }
}
