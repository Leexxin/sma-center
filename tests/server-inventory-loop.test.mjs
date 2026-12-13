import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {observedFacts,validateAuthority,compareInventory,repairedAgentUrl,recordObservation,reconcileOwner} from '../lib/inventory-loop.mjs';
import {normalizeSnapshot} from '../lib/sma-metrics.ts';
const now=1800000000000;
const asset={kind:'qemu',vmid:100,name:'guest',node:'pve',state:'running',macAddresses:['bc:24:11:00:00:01'],ipAddresses:['192.0.2.1'],cpuAllocated:4,memoryAllocatedBytes:4*1073741824};
const authority=(vms=[asset])=>validateAuthority({schemaVersion:1,sourceId:'pve:cluster',generatedAt:new Date(now).toISOString(),complete:true,vms},now);
const resource={id:'r',name:'label',url:'http://192.0.2.1',agent_url:'http:192.0.2.1:9108',status:'unknown',updated_at:1};
const raw=(timestamp=now)=>({schemaVersion:'v1',agentVersion:'v1.0.0',timestamp:new Date(timestamp).toISOString(),host:{hostname:'guest',os:'linux',architecture:'amd64',systemMountpoint:'/',identity:{machineIdHash:'a'.repeat(64)},interfaces:[{name:'ens18',mac:asset.macAddresses[0],up:true,addresses:['192.0.2.1']}]},cpu:{logicalCount:4,seconds:{}},memory:{totalBytes:4*1073741824},filesystems:[{mountpoint:'/',device:'vda',filesystemType:'ext4',sizeBytes:100}],disks:[],errors:[]});
const snap=(timestamp=now)=>normalizeSnapshot(raw(timestamp),new Date(timestamp).toISOString());
const obs=(id='r')=>({resource_id:id,facts:observedFacts(snap(),'pull')});
let sequence=0;
async function fixture(){process.env.SMA_CENTER_DATA_DIR=mkdtempSync(join(tmpdir(),'sma-inventory-test-'));return (await import(`../deploy/sqlite-env.mjs?inventory-fixture=${++sequence}`)).env.DB;}
async function add(db,id='r',owner='owner',kind='server'){await db.prepare('INSERT INTO resources(id,user_id,kind,name,url,agent_url,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,owner,kind,'label','http://192.0.2.1',kind==='server'?'http:192.0.2.1:9108':'','unknown',1,1).run();}

test('host additions are whitelisted and old snapshots remain compatible',()=>{
 const input=raw();input.host.password='must-not-pass';input.host.identity.rawMachineId='private';input.host.interfaces[0].token='private';
 const value=normalizeSnapshot(input);assert.equal(value.host.identity.machineIdHash,'a'.repeat(64));assert.ok(!JSON.stringify(value).includes('private'));assert.ok(!JSON.stringify(value).includes('must-not-pass'));
 delete input.host.interfaces;delete input.host.identity;assert.equal(normalizeSnapshot(input).hostname,'guest');
});
test('authority rejects stale, incomplete and duplicate VM lists',()=>{
 const base={schemaVersion:1,sourceId:'pve:cluster',generatedAt:new Date(now).toISOString(),complete:true,vms:[asset]};
 assert.throws(()=>validateAuthority({...base,complete:false},now));assert.throws(()=>validateAuthority({...base,generatedAt:new Date(now-300001).toISOString()},now));assert.throws(()=>validateAuthority({...base,vms:[asset,asset]},now));assert.equal(authority().vms[0].id,'qemu:100');
});
test('unique MAC binds while allocation and guest capacities stay separate',()=>{
 const result=compareInventory([resource],[obs()],[],authority(),now);assert.equal(result.rows[0].asset.id,'qemu:100');assert.equal(result.bindingsToWrite[0].basis,'unique-mac');
 const changed=authority([{...asset,cpuAllocated:8,memoryAllocatedBytes:8*1073741824}]);const row=compareInventory([resource],[obs()],[],changed,now).rows[0];
 assert.ok(row.issues.includes('cpu_allocation_differs'));assert.ok(row.issues.includes('memory_allocation_differs'));assert.equal(row.observation.logicalCpuCount,4);
});
test('IP alone does not bind; shared VM identity cannot be claimed twice',()=>{
 const o=obs();o.facts.interfaces=[];assert.equal(compareInventory([resource],[o],[],authority(),now).bindingsToWrite.length,0);
 const dup=compareInventory([resource,{...resource,id:'other'}],[obs(),obs('other')],[],authority(),now);assert.ok(dup.rows.every(r=>r.issues.includes('duplicate_machine_identity')));assert.equal(dup.bindingsToWrite.length,0);
});
test('ambiguous and shared VM matches are reported rather than merged',()=>{
 assert.equal(compareInventory([resource],[obs()],[],authority([asset,{...asset,vmid:101}]),now).bindingsToWrite.length,0);
 const other=obs('r2');other.facts.identity.machineIdHash='b'.repeat(64);const shared=compareInventory([resource,{...resource,id:'r2'}],[obs(),other],[],authority(),now);
 assert.ok(shared.rows.every(r=>r.issues.includes('asset_claimed_by_multiple_resources')));assert.equal(shared.bindingsToWrite.length,0);
});
test('saved binding with changed machine identity is blocked',()=>{
 const o=obs();o.facts.interfaces[0].mac='bc:24:11:00:00:02';const r=compareInventory([resource],[o],[{resource_id:'r',source_id:'pve:cluster',asset_id:'qemu:100'}],authority(),now);
 assert.ok(r.rows[0].issues.includes('binding_identity_mismatch'));assert.equal(r.bindingsToWrite.length,0);
});
test('only unambiguous malformed IP endpoint gets repaired',()=>{
 assert.equal(repairedAgentUrl('http:192.0.2.1:9108','http://192.0.2.1'),'http://192.0.2.1:9108');assert.equal(repairedAgentUrl('http:192.0.2.2:9108','http://192.0.2.1'),null);assert.equal(repairedAgentUrl('http:user:pass@192.0.2.1:9108','http://192.0.2.1'),null);assert.equal(repairedAgentUrl('http://192.0.2.1:9108','http://192.0.2.1'),null);
});
test('out-of-order and cross-owner samples cannot regress observations',async()=>{
 const db=await fixture();await add(db);await recordObservation(db,'owner','r',snap(),'pull');await recordObservation(db,'owner','r',snap(now-1000),'push');
 let saved=await db.prepare('SELECT observed_at,collection_mode FROM server_observations').first();assert.equal(saved.observed_at,now);assert.equal(saved.collection_mode,'pull');
 await recordObservation(db,'other-owner','r',snap(now+1000),'push');saved=await db.prepare('SELECT observed_at FROM server_observations').first();assert.equal(saved.observed_at,now);
});
test('repairs are atomic, idempotent and preserve credentials and labels',async()=>{
 const db=await fixture();await add(db);await recordObservation(db,'owner','r',snap(),'pull');await db.prepare('INSERT INTO agent_credentials VALUES(?,?,?,?,?,?)').bind('r','owner','ciphertext','iv',1,1).run();
 const result=await reconcileOwner(db,'owner',authority(),{now});assert.equal(result.plannedRepairs,1);const row=await db.prepare('SELECT agent_url,status,name FROM resources').first();assert.equal(row.agent_url,'http://192.0.2.1:9108');assert.equal(row.status,'online');assert.equal(row.name,'label');assert.equal((await db.prepare('SELECT ciphertext FROM agent_credentials').first()).ciphertext,'ciphertext');
 assert.equal((await reconcileOwner(db,'owner',authority(),{now:now+60000})).plannedRepairs,0);assert.equal((await db.prepare('SELECT * FROM inventory_reconcile_changes').all()).results.length,1);
});
test('offline agent and missing authority never delete a server',async()=>{
 const db=await fixture();await add(db);await recordObservation(db,'owner','r',snap(now-200000),'pull');const result=await reconcileOwner(db,'owner',null,{now});assert.equal(result.resourceDeletionEnabled,false);assert.ok(result.rows[0].issues.includes('authority_unavailable'));assert.equal((await db.prepare('SELECT status FROM resources').first()).status,'offline');assert.equal((await db.prepare('SELECT COUNT(*) n FROM resources').first()).n,1);
});
test('dirty metric/event/card cleanup is owner-scoped, archived, and keeps valid widgets',async()=>{
 const db=await fixture();await add(db);await add(db,'site','owner','site');await add(db,'theirs','other','site');
 for(const [id,owner] of [['site','owner'],['theirs','other']])await db.prepare('INSERT INTO monitor_samples VALUES(?,?,?,?,?)').bind(id,owner,now,'valid','{}').run();
 await db.prepare('INSERT INTO monitor_events(id,user_id,resource_id,kind,title,started_at) VALUES(?,?,?,?,?,?)').bind('bad-event','owner','site','offline','obsolete',now).run();
 const widgets=[{id:'valid',type:'resource',resourceId:'r'},{id:'site-valid',type:'resource',resourceId:'site'},{id:'bad',type:'resource',resourceId:'gone'},{id:'clock',type:'plugin',pluginId:'sma.clock',resourceId:''}];await db.prepare('INSERT INTO dashboards VALUES(?,?,?,?,?,?,?)').bind('board','owner','board',0,JSON.stringify(widgets),1,1).run();
 const result=await reconcileOwner(db,'owner',null,{now});assert.deepEqual(result.cleanup,{orphanSamples:1,orphanEvents:1,orphanCards:1});assert.equal((await db.prepare('SELECT COUNT(*) n FROM monitor_samples WHERE user_id=?').bind('owner').first()).n,0);assert.equal((await db.prepare('SELECT COUNT(*) n FROM monitor_samples WHERE user_id=?').bind('other').first()).n,1);
 assert.deepEqual(JSON.parse((await db.prepare('SELECT widgets FROM dashboards').first()).widgets).map(w=>w.id),['valid','site-valid','clock']);assert.ok((await db.prepare("SELECT before_json FROM inventory_reconcile_changes WHERE kind='orphan-cards'").first()).before_json.includes('gone'));
});
test('dry-run leaves resources and dirty rows unchanged',async()=>{
 const db=await fixture();await add(db);await reconcileOwner(db,'owner',null,{now,apply:false});assert.equal((await db.prepare('SELECT agent_url FROM resources').first()).agent_url,'http:192.0.2.1:9108');assert.equal((await db.prepare('SELECT COUNT(*) n FROM inventory_reconcile_changes').first()).n,0);
});
test('compare-and-swap protects concurrent resource edits',async()=>{
 const db=await fixture();await add(db);const wrapped={prepare:sql=>db.prepare(sql),batch:async ops=>{await db.prepare("UPDATE resources SET updated_at=2,status='warning' WHERE id='r'").run();return db.batch(ops);}};await reconcileOwner(wrapped,'owner',null,{now});const row=await db.prepare('SELECT agent_url,status FROM resources').first();assert.equal(row.status,'warning');assert.equal(row.agent_url,'http:192.0.2.1:9108');assert.equal((await db.prepare('SELECT COUNT(*) n FROM inventory_reconcile_changes').first()).n,0);
});

test('saved VMID remains visible when the authority is temporarily unavailable',()=>{
 const binding={resource_id:'r',source_id:'pve:cluster',asset_id:'qemu:100',binding_basis:'unique-mac',updated_at:now-60000};
 const result=compareInventory([resource],[obs()],[binding],null,now);
 assert.equal(result.rows[0].binding.assetId,'qemu:100');assert.equal(result.rows[0].binding.sourceId,'pve:cluster');
 assert.ok(result.rows[0].issues.includes('authority_unavailable'));assert.ok(!result.rows[0].issues.includes('unbound_asset'));
});
test('PVE display names and normal guest memory reservation are not identity mismatches',()=>{
 const o=obs();o.facts.memoryTotalBytes=3.3*1073741824;
 const result=compareInventory([resource],[o],[],authority([{...asset,name:'Production database'}]),now);
 assert.equal(result.rows[0].asset.name,'Production database');assert.equal(result.rows[0].observation.hostname,'guest');
 assert.ok(!result.rows[0].issues.includes('hostname_differs'));assert.ok(!result.rows[0].issues.includes('memory_allocation_differs'));
});

test('cloned OS machine IDs do not block distinct VM identities proven by unique MACs',()=>{
 const second=obs('r2');second.facts.interfaces=[{name:'ens18',mac:'bc:24:11:00:00:02',addresses:['192.0.2.2'],up:true}];
 const a=authority([asset,{...asset,vmid:101,macAddresses:['bc:24:11:00:00:02']}]);
 const result=compareInventory([resource,{...resource,id:'r2'}],[obs(),second],[],a,now);
 assert.equal(result.bindingsToWrite.length,2);assert.ok(result.rows.every(r=>r.issues.includes('duplicate_machine_identity')));
 assert.notEqual(result.rows[0].asset.id,result.rows[1].asset.id);
});
