import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';

const string = v => typeof v === 'string' ? v.slice(0,256) : '';
const positive = v => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : null;
const mac = v => /^(?:[a-f0-9]{2}:){5}[a-f0-9]{2}$/i.test(v || '') ? v.toLowerCase() : '';
export function observedFacts(snapshot, mode) {
 const h=snapshot.host || {};
 return {hostname:snapshot.hostname,os:h.os,architecture:h.architecture,osName:h.osName || '',osVersion:h.osVersion || '',kernelVersion:h.kernelVersion || '',
  identity:h.identity || {},interfaces:h.interfaces || [],systemMountpoint:h.systemMountpoint,agentVersion:snapshot.agentVersion,
  logicalCpuCount:positive(snapshot.cpu?.logicalCount),memoryTotalBytes:positive(snapshot.memory?.totalBytes),
  filesystems:(snapshot.filesystems || []).filter(f=>positive(f.sizeBytes)).map(f=>({mountpoint:f.mountpoint,device:f.device,filesystemType:f.filesystemType,sizeBytes:f.sizeBytes})),
  observedAt:Date.parse(snapshot.timestamp),receivedAt:Date.parse(snapshot.receivedAt),collectionMode:mode,
  quality:snapshot.errors?.length ? 'partial':'valid',errors:(snapshot.errors || []).map(e=>({collector:e.collector,code:e.code}))};
}

export function validateAuthority(input, now=Date.now()) {
 if(!input || input.schemaVersion!==1 || typeof input.sourceId!=='string' || !/^[a-zA-Z0-9._:-]{1,100}$/.test(input.sourceId) || input.complete!==true || !Array.isArray(input.vms) || input.vms.length>2000) throw new Error('INCOMPLETE_INVENTORY');
 const t=Date.parse(input.generatedAt);
 if(!Number.isFinite(t) || now-t>300000 || t-now>30000) throw new Error('STALE_INVENTORY');
 const ids=new Set();
 const vms=input.vms.map(v=>{
  if(!v || !['qemu','lxc','vm'].includes(v.kind) || !/^[a-zA-Z0-9._:-]{1,100}$/.test(String(v.vmid)) || typeof v.name!=='string' || !v.name.trim()) throw new Error('INVALID_ASSET');
  const id=v.kind+':'+v.vmid;
  if(ids.has(id)) throw new Error('DUPLICATE_ASSET');ids.add(id);
  return {id,vmid:String(v.vmid),kind:v.kind,name:string(v.name),node:string(v.node),state:['running','stopped','paused','unknown'].includes(v.state)?v.state:'unknown',
   systemUuid:typeof v.systemUuid==='string' && /^[a-f0-9-]{36}$/i.test(v.systemUuid)?v.systemUuid.toLowerCase():'',
   macAddresses:[...new Set((Array.isArray(v.macAddresses)?v.macAddresses:[]).map(mac).filter(Boolean))],
   ipAddresses:[...new Set((Array.isArray(v.ipAddresses)?v.ipAddresses:[]).filter(ip=>typeof ip==='string'&&isIP(ip)))],
   cpuAllocated:positive(v.cpuAllocated),memoryAllocatedBytes:positive(v.memoryAllocatedBytes),
   disks:(Array.isArray(v.disks)?v.disks:[]).map(d=>({device:string(d.device),allocatedBytes:positive(d.allocatedBytes)})),
   resourceId:string(v.resourceId)};
 });
 return {sourceId:input.sourceId,generatedAt:t,vms};
}

export function compareInventory(resources, observations, bindings, authority, now=Date.now()) {
 const rows=[], boundAssets=new Map();
 const identityOwners=new Map();
 for(const o of observations){const key=o.facts.identity?.machineIdHash;if(key){const x=identityOwners.get(key)||[];x.push(o.resource_id);identityOwners.set(key,x);}}
 const proposed=[];
 for(const r of resources){
  const o=observations.find(x=>x.resource_id===r.id), f=o?.facts;
  const issues=[];
  const savedBinding=bindings.find(b=>b.resource_id===r.id)||null;
  if(!f || now-f.observedAt>180000 || f.observedAt-now>30000) issues.push('agent_stale');
  const collision=f?.identity?.machineIdHash && identityOwners.get(f.identity.machineIdHash)?.length>1;
  if(collision) issues.push('duplicate_machine_identity');
  let asset=null,basis='';
  if(authority){
   const prior=bindings.find(b=>b.resource_id===r.id&&b.source_id===authority.sourceId);
   const explicit=authority.vms.filter(v=>v.resourceId===r.id);
   const uuid=f?.identity?.systemUuid;
   const macs=(f?.interfaces || []).map(i=>mac(i.mac)).filter(Boolean);
   const candidates=authority.vms.filter(v=>uuid&&v.systemUuid===uuid || v.macAddresses.some(m=>macs.includes(m)));
   if(explicit.length===1){asset=explicit[0];basis='explicit-resource-id';}
   else if(explicit.length>1){issues.push('ambiguous_asset');}
   else if(prior){asset=authority.vms.find(v=>v.id===prior.asset_id)||null;basis='saved-binding';if(!asset)issues.push('asset_missing_from_authority');}
   else if(candidates.length===1){asset=candidates[0];basis=uuid&&asset.systemUuid===uuid?'system-uuid':'unique-mac';}
   else if(candidates.length>1){issues.push('ambiguous_asset');}
   if(!asset&&!issues.includes('ambiguous_asset')&&!issues.includes('asset_missing_from_authority'))issues.push('unbound_asset');
   if(asset){
    if(basis==='saved-binding' && ((uuid && asset.systemUuid && uuid!==asset.systemUuid) || (macs.length && asset.macAddresses.length && !asset.macAddresses.some(m=>macs.includes(m))))) issues.push('binding_identity_mismatch');
    if(boundAssets.has(asset.id)){issues.push('asset_claimed_by_multiple_resources');const other=rows.find(x=>x.resourceId===boundAssets.get(asset.id));if(other)other.issues.push('asset_claimed_by_multiple_resources');}
    else boundAssets.set(asset.id,r.id);
    proposed.push({resourceId:r.id,assetId:asset.id,basis});
    // PVE display labels and guest OS hostnames are independent identifiers.
    if(f?.logicalCpuCount&&asset.cpuAllocated&&f.logicalCpuCount!==asset.cpuAllocated)issues.push('cpu_allocation_differs');
    // Guest usable memory is lower than virtual allocation. Preserve both, flag
    // only a material gap (>25% and >1 GiB); never rewrite one into the other.
    if(f?.memoryTotalBytes&&asset.memoryAllocatedBytes&&Math.abs(f.memoryTotalBytes-asset.memoryAllocatedBytes)>Math.max(1073741824,asset.memoryAllocatedBytes*.25))issues.push('memory_allocation_differs');
   }
  }else issues.push('authority_unavailable');
  rows.push({resourceId:r.id,name:r.name,agentUrl:r.agent_url,binding:savedBinding?{sourceId:savedBinding.source_id,assetId:savedBinding.asset_id,basis:savedBinding.binding_basis,lastVerifiedAt:savedBinding.updated_at}:null,observation:f||null,asset,bindingBasis:basis,issues:[...new Set(issues)]});
 }
 const bindingsToWrite=proposed.filter(p=>!rows.find(r=>r.resourceId===p.resourceId).issues.some(i=>['ambiguous_asset','asset_claimed_by_multiple_resources','agent_stale','binding_identity_mismatch'].includes(i)));
 return {rows,bindingsToWrite,unmanagedAssets:authority?authority.vms.filter(v=>!boundAssets.has(v.id)):[]};
}

export function repairedAgentUrl(value, resourceUrl) {
 if(typeof value!=='string'||!/^https?:[^/]/.test(value))return null;
 try{
  const url=new URL(value.replace(/^(https?):/, '$1://')), resource=new URL(resourceUrl);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash||url.pathname!=='/'||!isIP(url.hostname)||url.hostname!==resource.hostname)return null;
  return url.origin;
 }catch{return null;}
}

export async function recordObservation(db, userId, resourceId, snapshot, mode) {
 const facts=observedFacts(snapshot,mode);
 if(!Number.isFinite(facts.observedAt)||!Number.isFinite(facts.receivedAt))return;
 // Same timestamp does not refresh age. Older push/pull samples cannot regress facts.
 await db.prepare(`INSERT INTO server_observations(resource_id,user_id,observed_at,received_at,facts,collection_mode)
  SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM resources WHERE id=? AND user_id=? AND kind='server')
  ON CONFLICT(resource_id) DO UPDATE SET observed_at=excluded.observed_at,received_at=excluded.received_at,facts=excluded.facts,collection_mode=excluded.collection_mode
  WHERE excluded.user_id=server_observations.user_id AND excluded.observed_at>server_observations.observed_at`)
  .bind(resourceId,userId,facts.observedAt,facts.receivedAt,JSON.stringify(facts),mode,resourceId,userId).run();
}

export async function reconcileOwner(db,userId,authority,{now=Date.now(),apply=true}={}){
 const resources=(await db.prepare("SELECT id,name,url,agent_url,status,updated_at FROM resources WHERE user_id=? AND kind='server' ORDER BY id").bind(userId).all()).results;
 const observations=(await db.prepare('SELECT resource_id,facts FROM server_observations WHERE user_id=?').bind(userId).all()).results.map(r=>({...r,facts:JSON.parse(r.facts)}));
 const bindings=(await db.prepare('SELECT * FROM inventory_asset_bindings WHERE user_id=?').bind(userId).all()).results;
 const comparison=compareInventory(resources,observations,bindings,authority,now);
 const repairs=[];
 for(const r of resources){
  const f=observations.find(o=>o.resource_id===r.id)?.facts;
  const endpoint=repairedAgentUrl(r.agent_url,r.url);
  const status=f&&now-f.observedAt<=180000&&f.observedAt<=now+30000?(f.quality==='partial'?'warning':'online'):f?'offline':'unknown';
  if(endpoint||status!==r.status)repairs.push({id:r.id,before:{agentUrl:r.agent_url,status:r.status,updatedAt:r.updated_at},after:{agentUrl:endpoint||r.agent_url,status}});
 }
 const runId=randomUUID(),ops=[];
 const cleanup=await cleanupPlan(db,userId);
 if(apply)ops.push(...cleanupStatements(db,userId,runId,cleanup,now));
 if(apply){
  for(const r of repairs){
   // Compare-and-swap protects concurrent resource edits. Archive only rows that
   // still match this run's baseline, in the same atomic batch as the update.
   ops.push(db.prepare(`INSERT INTO inventory_reconcile_changes(id,run_id,user_id,resource_id,kind,before_json,after_json,created_at)
    SELECT ?,?,?,?,'resource-repair',?,?,? WHERE EXISTS(SELECT 1 FROM resources WHERE id=? AND user_id=? AND updated_at=? AND agent_url=? AND status=?)`)
    .bind(randomUUID(),runId,userId,r.id,JSON.stringify(r.before),JSON.stringify(r.after),now,r.id,userId,r.before.updatedAt,r.before.agentUrl,r.before.status));
   ops.push(db.prepare('UPDATE resources SET agent_url=?,status=?,updated_at=? WHERE id=? AND user_id=? AND updated_at=? AND agent_url=? AND status=?')
    .bind(r.after.agentUrl,r.after.status,now,r.id,userId,r.before.updatedAt,r.before.agentUrl,r.before.status));
  }
  for(const b of comparison.bindingsToWrite)ops.push(db.prepare(`INSERT INTO inventory_asset_bindings(user_id,resource_id,source_id,asset_id,binding_basis,updated_at) VALUES(?,?,?,?,?,?)
   ON CONFLICT(user_id,resource_id) DO UPDATE SET source_id=excluded.source_id,asset_id=excluded.asset_id,binding_basis=excluded.binding_basis,updated_at=excluded.updated_at`)
   .bind(userId,b.resourceId,authority.sourceId,b.assetId,b.basis,now));
 }
 const summary={cleanup:{orphanSamples:cleanup.samples.length,orphanEvents:cleanup.events.length,orphanCards:cleanup.boards.reduce((n,b)=>n+b.removedIds.length,0)},scanned:resources.length,plannedRepairs:repairs.length,authority:authority?{sourceId:authority.sourceId,generatedAt:authority.generatedAt}:null,
  matched:comparison.rows.filter(r=>r.asset).length,unmanagedAssets:comparison.unmanagedAssets,rows:comparison.rows,mode:apply?'apply':'dry-run',resourceDeletionEnabled:false};
 // Keep a bounded audit log: only the latest 200 runs per owner. Change archives
 // are retained independently and are never deleted with run summaries.
 ops.push(db.prepare('INSERT INTO inventory_reconcile_runs(id,user_id,started_at,completed_at,summary) VALUES(?,?,?,?,?)').bind(runId,userId,now,now,JSON.stringify(summary)));
 ops.push(db.prepare('DELETE FROM inventory_reconcile_runs WHERE user_id=? AND id NOT IN (SELECT id FROM inventory_reconcile_runs WHERE user_id=? ORDER BY completed_at DESC,id DESC LIMIT 200)').bind(userId,userId));
 await db.batch(ops);
 return {runId,...summary};
}


async function cleanupPlan(db,userId){
 const samples=(await db.prepare("SELECT rowid AS row_id,* FROM monitor_samples m WHERE m.user_id=? AND NOT EXISTS(SELECT 1 FROM resources r WHERE r.id=m.resource_id AND r.user_id=m.user_id AND r.kind='server') LIMIT 100").bind(userId).all()).results;
 const events=(await db.prepare("SELECT * FROM monitor_events m WHERE m.user_id=? AND NOT EXISTS(SELECT 1 FROM resources r WHERE r.id=m.resource_id AND r.user_id=m.user_id AND r.kind='server') LIMIT 100").bind(userId).all()).results;
 const resources=(await db.prepare('SELECT id FROM resources WHERE user_id=?').bind(userId).all()).results;
 const ids=new Set(resources.map(r=>r.id)),boards=[];
 for(const board of (await db.prepare('SELECT id,revision,widgets FROM dashboards WHERE user_id=?').bind(userId).all()).results){
  let widgets;try{widgets=JSON.parse(board.widgets);}catch{continue;}
  if(!Array.isArray(widgets))continue;
  const removed=widgets.filter(w=>w.type==='resource'&&typeof w.resourceId==='string'&&w.resourceId&&!ids.has(w.resourceId));
  if(removed.length)boards.push({...board,removedIds:[...new Set(removed.map(w=>w.resourceId))],remaining:widgets.filter(w=>!removed.includes(w))});
 }
 return {samples,events,boards};
}
function cleanupStatements(db,userId,runId,cleanup,now){
 const ops=[];
 for(const row of cleanup.samples){
  const condition="m.rowid=? AND m.user_id=? AND m.payload=? AND NOT EXISTS(SELECT 1 FROM resources r WHERE r.id=m.resource_id AND r.user_id=m.user_id AND r.kind='server')";
  ops.push(db.prepare(`INSERT INTO inventory_reconcile_changes(id,run_id,user_id,resource_id,kind,before_json,after_json,created_at) SELECT ?,?,?,?,'orphan-sample',?,'null',? WHERE EXISTS(SELECT 1 FROM monitor_samples m WHERE ${condition})`)
   .bind(randomUUID(),runId,userId,row.resource_id,JSON.stringify(row),now,row.row_id,userId,row.payload));
  ops.push(db.prepare(`DELETE FROM monitor_samples AS m WHERE ${condition}`).bind(row.row_id,userId,row.payload));
 }
 for(const row of cleanup.events){
  const condition="m.id=? AND m.user_id=? AND NOT EXISTS(SELECT 1 FROM resources r WHERE r.id=m.resource_id AND r.user_id=m.user_id AND r.kind='server')";
  ops.push(db.prepare(`INSERT INTO inventory_reconcile_changes(id,run_id,user_id,resource_id,kind,before_json,after_json,created_at) SELECT ?,?,?,?,'orphan-event',?,'null',? WHERE EXISTS(SELECT 1 FROM monitor_events m WHERE ${condition})`)
   .bind(randomUUID(),runId,userId,row.resource_id,JSON.stringify(row),now,row.id,userId));
  ops.push(db.prepare(`DELETE FROM monitor_events AS m WHERE ${condition}`).bind(row.id,userId));
 }
 for(const board of cleanup.boards){
  const guard=`NOT EXISTS(SELECT 1 FROM resources WHERE user_id=? AND id IN (${board.removedIds.map(()=>'?').join(',')}))`;
  const tail=[board.id,userId,board.revision,userId,...board.removedIds];
  ops.push(db.prepare(`INSERT INTO inventory_reconcile_changes(id,run_id,user_id,resource_id,kind,before_json,after_json,created_at) SELECT ?,?,?,NULL,'orphan-cards',?,?,? WHERE EXISTS(SELECT 1 FROM dashboards WHERE id=? AND user_id=? AND revision=? AND ${guard})`)
   .bind(randomUUID(),runId,userId,JSON.stringify({id:board.id,revision:board.revision,widgets:board.widgets}),JSON.stringify(board.remaining),now,...tail));
  ops.push(db.prepare(`UPDATE dashboards SET widgets=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? AND ${guard}`).bind(JSON.stringify(board.remaining),now,...tail));
 }
 return ops;
}
