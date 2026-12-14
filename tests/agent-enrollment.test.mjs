import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { AgentEnrollment, enrollmentHash } from '../deploy/agent-enrollment.mjs';
import { parseWidgets } from '../lib/workspace-model.ts';

const directory = mkdtempSync(join(tmpdir(),'sma-push-test-'));
process.env.SMA_CENTER_DATA_DIR = directory;
const {env:{DB:db}} = await import('../deploy/sqlite-env.mjs');
const key='a'.repeat(43), id='test-push-device', keysFile=join(directory,'keys.json');
writeFileSync(keysFile,JSON.stringify([{hash:enrollmentHash(key),resourceId:id,agentUrl:'http://192.0.2.82'}]));
let now=Date.now();
const receiver=new AgentEnrollment({db,keysFile,now:()=>now});
const snapshot=()=>({schemaVersion:'v1',agentVersion:'v0.3.0-dev',timestamp:new Date(now).toISOString(),host:{hostname:'push-node',os:'linux',architecture:'amd64',systemMountpoint:'/'},cpu:{logicalCount:1,seconds:{cpu0:{idle:now/100,user:now/200}}},memory:{totalBytes:1000,availableBytes:400},filesystems:[{device:'root',mountpoint:'/',sizeBytes:1000,availableBytes:700}],errors:[],bootTimeSeconds:1});
async function report(input=snapshot(),headers={}){
 const request=Readable.from([Buffer.from(JSON.stringify(input))]);request.method='POST';request.headers={'content-type':'application/json',authorization:`Bearer ${key}`,...headers};
 let status,body;const response={setHeader(){},writeHead(s){status=s},end(v){body=JSON.parse(v)}};
 assert.equal(await receiver.handle(request,response,new URL('http://center/api/agent-reports')),true);
 return {status,body};
}
const count=async table=>await db.prepare(`SELECT COUNT(*) n FROM ${table}`).first('n');

test('push requires device auth, normalizes metadata, waits for approval and rejects replay',async()=>{
 assert.equal((await report(snapshot(),{authorization:'Bearer invalid'})).status,401);
 assert.equal((await report(snapshot(),{origin:'http://evil'})).status,403);
 const raw=snapshot();raw.processes=[{password:'must-not-persist'}];raw.errors=[{collector:'filesystem',code:'collection_failed',message:'secret-path'}];
 assert.deepEqual((await report(raw)),{status:200,body:{state:'pending',nextReportSeconds:30}});
 assert.equal(await count('resources'),0);assert.equal(await count('dashboards'),0);assert.equal(await count('monitor_samples'),0);
 const row=await db.prepare('SELECT * FROM agent_reports WHERE id=?').bind(id).first();
 assert(!row.snapshot.includes('must-not-persist'));assert(!row.snapshot.includes('secret-path'));assert(!row.snapshot.includes(key));
 assert.equal((await report()).status,429);
 now+=6000;assert.equal((await report(raw)).status,409);
});
test('owner can ignore and reconsider without creating resources',async()=>{
 await receiver.decide(id,'ignore');now+=6000;
 assert.equal((await report()).body.state,'ignored');assert.equal(await count('resources'),0);
 await receiver.decide(id,'reconsider');now+=6000;assert.equal((await report()).body.state,'pending');
});
test('approval atomically creates one resource/card and duplicate reports never duplicate them',async()=>{
 await receiver.decide(id,'accept');await receiver.decide(id,'accept');
 assert.equal(await count('resources'),1);assert.equal(await count('dashboards'),1);
 const board=await db.prepare('SELECT * FROM dashboards').first();
 assert.equal(parseWidgets(JSON.parse(board.widgets)).length,1);
 assert.equal(await count('agent_credentials'),0);
 now+=30000;assert.equal((await report()).body.state,'accepted');
 const row=await db.prepare('SELECT snapshot FROM agent_reports WHERE id=?').bind(id).first();const s=JSON.parse(row.snapshot);
 assert(s.metrics.cpuPercent!==null);assert.equal(s.metrics.memoryPercent,60);
 assert.equal((await db.prepare('SELECT * FROM dashboards').first()).revision,board.revision);
 assert.equal(await count('resources'),1);
});
test('approval appends without losing current layout and changes revision; rollback prevents partial adoption',async()=>{
 const next='next-device';writeFileSync(keysFile,JSON.stringify([{hash:enrollmentHash(key),resourceId:next,agentUrl:'http://192.0.2.83'}]));
 now+=30000;await report();
 const board=await db.prepare('SELECT * FROM dashboards').first();
 const widgets=parseWidgets(JSON.parse(board.widgets));while(widgets.length<60)widgets.push({...widgets[0],id:`extra-${widgets.length}`});
 await db.prepare('UPDATE dashboards SET widgets=? WHERE id=?').bind(JSON.stringify(widgets),board.id).run();
 await assert.rejects(receiver.decide(next,'accept'),/面板已满/);assert.equal(await count('resources'),1);
 assert.equal((await db.prepare('SELECT state FROM agent_reports WHERE id=?').bind(next).first()).state,'pending');
 await db.prepare('UPDATE dashboards SET widgets=? WHERE id=?').bind(JSON.stringify(widgets.slice(0,2)),board.id).run();
 await receiver.decide(next,'accept');
 const saved=await db.prepare('SELECT * FROM dashboards').first();assert.equal(saved.revision,board.revision+1);assert.equal(JSON.parse(saved.widgets).length,3);
 const rev=JSON.parse(readFileSync(keysFile,'utf8'));rev[0].revoked=true;writeFileSync(keysFile,JSON.stringify(rev));now+=6000;assert.equal((await report()).status,401);
});
test('stale and malformed timestamps never enter the inbox',async()=>{
 writeFileSync(keysFile,JSON.stringify([{hash:enrollmentHash(key),resourceId:'stale-device',agentUrl:'http://192.0.2.84'}]));
 now+=30000;const old=snapshot();old.timestamp=new Date(now-100000).toISOString();assert.equal((await report(old)).status,400);
 now+=6000;const wrong=snapshot();wrong.schemaVersion='v99';assert.equal((await report(wrong)).status,400);
 assert.equal(await count('agent_reports'),2);
});
test('concurrent board deletion during approval rolls back resource creation and decision',async()=>{
 const board=await db.prepare('SELECT * FROM dashboards').first();
 const raw=await db.prepare('SELECT * FROM agent_reports LIMIT 1').first();const raceId='race-device';
 await db.prepare("INSERT INTO agent_reports (id,user_id,name,agent_url,state,snapshot,last_seen,created_at) VALUES (?,'selfhost:admin','race-node','http://192.0.2.99','pending',?,?,?)").bind(raceId,raw.snapshot,now,now).run();
 const racing=new AgentEnrollment({keysFile,now:()=>now,db:{...db,batch:async ops=>{await db.prepare('DELETE FROM dashboards WHERE id=?').bind(board.id).run();return db.batch(ops)}}});
 await assert.rejects(racing.decide(raceId,'accept'),/malformed JSON/);
 assert.equal(await count('resources'),2);
 assert.equal((await db.prepare('SELECT state FROM agent_reports WHERE id=?').bind(raceId).first()).state,'pending');
});

test('automatic discovery creates only a pending identity; persists, throttles and respects revocation',async()=>{
 const deviceKey='z'.repeat(43),automatic=new AgentEnrollment({db,keysFile,now:()=>now,autoEnrollment:true,windowsUpdate:async()=>({version:'0.3.3-rc.1',sha256:'1'.repeat(64),size:100,downloadPath:'/api/agent-updates/windows/package?sha256='+'1'.repeat(64)}),windowsPackage:async()=>({body:Buffer.from('msi'),asset:{name:'sma_test_windows_amd64.msi'}})});
 const call=async(path,key=deviceKey,method='POST',data=snapshot())=>{
  const req=Readable.from(method==='POST'?[Buffer.from(JSON.stringify(data))]:[]);req.method=method;req.headers={'content-type':'application/json',authorization:`Bearer ${key}`};req.socket={remoteAddress:'192.0.2.90'};
  let status,body;const res={setHeader(){},writeHead(n){status=n},end(b){body=Buffer.isBuffer(b)?b:JSON.parse(b)}};await automatic.handle(req,res,new URL('http://center'+path));return{status,body};
 };
 const before=await count('resources');now+=6000;
 assert.equal((await call('/api/agent-reports')).status,401);
 assert.equal((await call('/api/agent-updates/windows',deviceKey,'GET')).status,401);
 assert.equal((await call('/api/agent-discovery')).body.state,'pending');
 assert.equal(await count('resources'),before);
 const row=await db.prepare('SELECT * FROM agent_reports WHERE report_key_hash=?').bind(enrollmentHash(deviceKey)).first();assert(row);assert.equal(row.agent_url,'http://192.0.2.90:9108');assert(!row.snapshot.includes(deviceKey));
 assert.equal((await call('/api/agent-discovery','y'.repeat(43))).status,429);
 const restarted=new AgentEnrollment({db,keysFile,now:()=>now,autoEnrollment:false});assert.equal((await restarted.ticket(deviceKey)).resourceId,row.id);
 assert.equal((await call('/api/agent-updates/windows',deviceKey,'GET')).body.version,'0.3.3-rc.1');
 assert.equal((await call('/api/agent-updates/windows/package?sha256='+'1'.repeat(64),deviceKey,'GET')).body.toString(),'msi');
 assert.equal((await call('/api/agent-updates/windows/package?sha256='+'1'.repeat(64),deviceKey,'GET')).status,429);
 await automatic.decide(row.id,'ignore');now+=6000;assert.equal((await call('/api/agent-discovery')).body.state,'ignored');
 await db.prepare('UPDATE agent_reports SET key_revoked=1 WHERE id=?').bind(row.id).run();now+=6000;
 assert.equal((await call('/api/agent-discovery')).status,401);assert.equal((await call('/api/agent-updates/windows',deviceKey,'GET')).status,401);
 writeFileSync(keysFile,JSON.stringify([{hash:enrollmentHash('v'.repeat(43)),resourceId:'revoked-manual',revoked:true}]));
 assert.equal((await call('/api/agent-discovery','v'.repeat(43))).status,401);
});
