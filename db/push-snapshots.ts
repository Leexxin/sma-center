import { getRawDb } from './index';
import type { LiveSnapshot } from '../lib/sma-metrics';
export async function getPushSnapshot(userId: string, resourceId: string): Promise<LiveSnapshot | null> {
  const row = await getRawDb().prepare("SELECT a.snapshot FROM agent_reports a JOIN resources r ON r.id=a.resource_id AND r.user_id=a.user_id WHERE a.user_id=? AND a.resource_id=? AND a.state='accepted' AND r.kind='server'").bind(userId, resourceId).first<{snapshot:string}>();
  return row ? JSON.parse(row.snapshot) as LiveSnapshot : null;
}
