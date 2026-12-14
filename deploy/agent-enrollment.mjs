import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { readFileSync } from 'node:fs';
import { normalizeSnapshot, metrics } from '../lib/sma-metrics.ts';
import { nativePage, escapeHtml as esc } from './console-pages.mjs';

export function enrollmentUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) throw new Error('INVALID_URL');
  return url.origin;
}
export const enrollmentHash = token => createHash('sha256').update(token).digest('hex');
const owner = 'selfhost:admin';

// Keys are issued per device; none of these requests can create resources or cards.
export class AgentEnrollment {
  constructor({ db, keysFile, bound = () => true, now = Date.now, autoEnrollment = false, windowsUpdate = async () => null, windowsPackage = async () => null }) {
    Object.assign(this, { db, keysFile, bound, now, autoEnrollment, windowsUpdate, windowsPackage });
    this.busy = false;
    this.attempts = new Map();
    this.updateAttempts=new Map();this.activeDownloads=0;
  }
  async handle(request, response, url) {
    if(['/api/agent-updates/windows','/api/agent-updates/windows/package'].includes(url.pathname))return this.updates(request,response,url);
    const discovery = url.pathname === '/api/agent-discovery';
    if (!discovery && url.pathname !== '/api/agent-reports') return false;
    const reply = (status, body) => { response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); response.end(JSON.stringify(body)); };
    if (request.method !== 'POST') { reply(405, { code: 'METHOD_NOT_ALLOWED' }); return true; }
    if (request.headers.origin || request.headers.cookie) { reply(403, { code: 'MACHINE_AUTH_REQUIRED' }); return true; }
    if (!this.bound()) { reply(503, { code: 'CENTER_NOT_BOUND' }); return true; }
    const key = String(request.headers.authorization || '').match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const digest = enrollmentHash(key || '');
    let ticket = await this.ticket(key);
    if(ticket?.revoked){reply(401,{code:'REPORT_KEY_REVOKED'});return true;}
    if (!key || (!ticket && !(discovery && this.autoEnrollment))) { reply(401, { code: 'INVALID_REPORT_KEY' }); return true; }
    const now = this.now();
    for (const [hash, time] of this.attempts) if (now - time >= 5000) this.attempts.delete(hash);
    const remote = String(request.socket?.remoteAddress || 'unknown');
    const bucket = ticket ? digest : 'new:'+remote;
    if (this.busy || this.attempts.has(bucket)) { response.setHeader('Retry-After', '5'); reply(429, { code: 'RETRY_LATER' }); return true; }
    this.attempts.set(bucket, now);
    const newIdentity = !ticket;
    ticket ||= {resourceId:randomUUID()};
    this.busy = true;
    request.setTimeout?.(10_000, () => request.destroy());
    try {
      if (request.headers['content-type'] !== 'application/json') { reply(415, { code: 'JSON_REQUIRED' }); return true; }
      let size = 0; const chunks = [];
      for await (const chunk of request) { size += chunk.length; if (size > 1_000_000) { reply(413, { code: 'BODY_TOO_LARGE' }); return true; } chunks.push(chunk); }
      let current;
      try {
        current = normalizeSnapshot(JSON.parse(Buffer.concat(chunks).toString('utf8')), new Date(now).toISOString());
        const age = now - Date.parse(current.timestamp);
        if (age > 90_000 || age < -30_000 || current.hostname === '未知' || current.hostname.length > 80) throw new Error('INVALID_SAMPLE');
      } catch { reply(400, { code: 'INVALID_SNAPSHOT' }); return true; }
      const db = this.db, previous = await db.prepare('SELECT * FROM agent_reports WHERE id=?').bind(ticket.resourceId).first();
      if (previous?.state === 'ignored') { reply(200, { state: 'ignored', nextReportSeconds: 300 }); return true; }
      if (previous && Date.parse(current.timestamp) <= Date.parse(JSON.parse(previous.snapshot).timestamp)) { reply(409, { code: 'OUT_OF_ORDER' }); return true; }
      if (!previous) {
        const count = await db.prepare("SELECT COUNT(*) AS n FROM agent_reports WHERE state='pending'").first();
        if (count.n >= 100) { reply(503, { code: 'INBOX_FULL' }); return true; }
      }
      const baseline = previous && now - previous.last_seen <= 90_000 ? JSON.parse(previous.snapshot) : undefined;
      const value = { ...current, metrics: metrics(current, baseline) };
      const ip = String(request.socket?.remoteAddress || '').replace(/^::ffff:/,'');
      const address = ticket.agentUrl || (isIP(ip) ? `http://${ip.includes(':') ? `[${ip}]` : ip}:9108` : '');
      await db.prepare(`INSERT INTO agent_reports (id,user_id,name,agent_url,state,snapshot,last_seen,created_at,resource_id,report_key_hash)
        VALUES (?,?,?,?,'pending',?,?,?,NULL,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,snapshot=excluded.snapshot,last_seen=excluded.last_seen`)
        .bind(ticket.resourceId, owner, current.hostname, address, JSON.stringify(value), now, now, newIdentity ? digest : null).run();
      reply(200, { state: previous?.state || 'pending', nextReportSeconds: 30 });
    } catch { reply(503, { code: 'REPORT_UNAVAILABLE' }); }
    finally { request.setTimeout?.(0); this.busy = false; }
    return true;
  }

  async ticket(key){
    if(!/^[A-Za-z0-9_-]{43}$/.test(key||''))return null;
    const digest=enrollmentHash(key);let tickets=[];
    try{tickets=JSON.parse(readFileSync(this.keysFile,'utf8'));}catch{}
    const manual=Array.isArray(tickets)&&tickets.find(t=>typeof t.hash==='string'&&/^[a-f0-9]{64}$/.test(t.hash)&&timingSafeEqual(Buffer.from(t.hash,'hex'),Buffer.from(digest,'hex')));
    if(manual)return manual;
    const known=await this.db.prepare('SELECT id,key_revoked FROM agent_reports WHERE report_key_hash=?').bind(digest).first();
    return known?{resourceId:known.id,revoked:!!known.key_revoked}:null;
  }
  async updates(request,response,url){
    const reply=(status,body)=>{response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(body));};
    if(request.method!=='GET'){reply(405,{code:'METHOD_NOT_ALLOWED'});return true;}
    if(request.headers.origin||request.headers.cookie){reply(403,{code:'MACHINE_AUTH_REQUIRED'});return true;}
    if(!this.bound()){reply(503,{code:'CENTER_NOT_BOUND'});return true;}
    const key=String(request.headers.authorization||'').match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    try{
      const ticket=await this.ticket(key);if(!ticket||ticket.revoked){reply(401,{code:'INVALID_REPORT_KEY'});return true;}
      if(url.pathname.endsWith('/package')){
        const digest=url.searchParams.get('sha256');
        if(url.searchParams.size!==1||!/^[a-f0-9]{64}$/.test(digest||'')){reply(400,{code:'INVALID_UPDATE_DIGEST'});return true;}
        const keyHash=enrollmentHash(key),now=this.now();for(const [k,t]of this.updateAttempts)if(now-t>=10000)this.updateAttempts.delete(k);
        if(this.activeDownloads>=2||this.updateAttempts.has(keyHash)){response.setHeader('Retry-After','10');reply(429,{code:'RETRY_LATER'});return true;}
        this.updateAttempts.set(keyHash,now);this.activeDownloads++;let handedOff=false,released=false;
        const release=()=>{if(!released){released=true;this.activeDownloads--;}};
        request.setTimeout?.(600000,()=>request.destroy());
        try{
          const result=await this.windowsPackage(digest);if(!result)throw Error('UPDATE_NOT_AVAILABLE');
          if(response.destroyed)return true;
          response.once?.('finish',release);response.once?.('close',release);
          response.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':result.body.length,'Content-Disposition':`attachment; filename="${result.asset.name}"`,'Cache-Control':'no-store'});
          response.end(result.body);handedOff=true;if(!response.once)release();return true;
        }finally{if(!handedOff)release();}
      }
      const update=await this.windowsUpdate();if(!update){reply(503,{code:'UPDATE_NOT_AVAILABLE'});return true;}
      reply(200,update);
    }catch{reply(503,{code:'UPDATE_UNAVAILABLE'});}
    return true;
  }

  async decide(id, action, boardId = '') {
    if (this.busy) throw new Error('操作处理中，请重试。');
    this.busy = true;
    try { return await this.applyDecision(id, action, boardId); } finally { this.busy = false; }
  }
  async applyDecision(id, action, boardId = '') {
    const db = this.db, now = this.now();
    const row = await db.prepare('SELECT * FROM agent_reports WHERE id=? AND user_id=?').bind(id, owner).first();
    if (!row) throw new Error('通知不存在。');
    if (action === 'ignore' || action === 'reconsider') {
      if (row.state === 'accepted' && row.resource_id) throw new Error('已接入的主机请从资源页管理。');
      await db.prepare('UPDATE agent_reports SET state=? WHERE id=? AND user_id=?').bind(action === 'ignore' ? 'ignored' : 'pending', id, owner).run();
      return;
    }
    if (action !== 'accept') throw new Error('操作无效。');
    if (row.state === 'accepted' && row.resource_id) return;
    if (row.state !== 'pending' || now - row.last_seen > 90_000) throw new Error('请等待主机重新上报后再添加。');
    const boards = (await db.prepare('SELECT * FROM dashboards WHERE user_id=? ORDER BY created_at,id').bind(owner).all()).results;
    const board = boardId ? boards.find(b => b.id === boardId) : boards[0];
    if (boardId && !board) throw new Error('面板不存在，请刷新后重试。');
    if (!row.agent_url) throw new Error('缺少主机地址，请重新签发配置。');
    if (board && JSON.parse(board.widgets).length >= 60) throw new Error('面板已满，请选择其他面板。');
    const existing = await db.prepare('SELECT id,user_id,kind FROM resources WHERE id=?').bind(id).first();
    if (existing && (existing.user_id !== owner || existing.kind !== 'server')) throw new Error('资源冲突。');
    const widget = { version: 1, id: randomUUID(), type: 'resource', title: row.name, size: 'medium', resourceId: id, metric: 'cpuPercent', text: '', threshold: 90, icon: 'server' };
    const ops = [];
    if (!existing) ops.push(db.prepare(`INSERT INTO resources (id,user_id,kind,name,url,description,category,status,note,pinned,cpu_usage,temperature,memory_usage,disk_usage,agent_url,created_at,updated_at)
      VALUES (?,?,'server',?,?,'SMA 主动上报','服务器','unknown','',0,0,0,0,0,'',?,?)`).bind(id, owner, row.name, row.agent_url, now, now));
    if (!boards.some(b => JSON.parse(b.widgets).some(w => w.resourceId === id))) {
      if (board) ops.push(db.prepare(`UPDATE dashboards SET widgets=CASE WHEN json_array_length(widgets)<60 THEN json_insert(widgets,'$[#]',json(?)) ELSE json('BOARD_FULL') END,revision=revision+1,updated_at=? WHERE id=? AND user_id=?`).bind(JSON.stringify(widget), now, board.id, owner));
      else ops.push(db.prepare("INSERT INTO dashboards (id,user_id,name,revision,widgets,created_at,updated_at) VALUES (?,?,'总览',0,?,?,?)").bind(`default:${owner}`, owner, JSON.stringify([widget]), now, now));
    }
    ops.push(db.prepare("UPDATE agent_reports SET state='accepted',resource_id=? WHERE id=? AND user_id=?").bind(id, id, owner));
    ops.push(db.prepare("SELECT CASE WHEN EXISTS (SELECT 1 FROM dashboards d,json_each(d.widgets) w WHERE d.user_id=? AND json_extract(w.value,'$.resourceId')=?) THEN 1 ELSE json('CARD_WRITE_CONFLICT') END").bind(owner,id));
    await db.batch(ops);
  }

  async review(request, url, { form, html, redirect, presentation }) {
    if (url.pathname !== '/notifications') return false;
    let error = '';
    if (request.method === 'POST') {
      const values = await form();
      try { await this.decide(values.get('id'), values.get('action'), values.get('board') || ''); redirect('/notifications'); return true; }
      catch (e) { error = ['通知不存在。','已接入的主机请从资源页管理。','操作无效。','请等待主机重新上报后再添加。','面板不存在，请刷新后重试。','面板已满，请选择其他面板。','资源冲突。'].includes(e.message) ? e.message : '操作失败，请刷新后重试。'; }
    } else if (request.method !== 'GET') { html(405, 'Method not allowed'); return true; }
    const rows = (await this.db.prepare('SELECT id,name,agent_url,state,last_seen,snapshot,resource_id FROM agent_reports WHERE user_id=? ORDER BY created_at DESC LIMIT 200').bind(owner).all()).results;
    const cards = rows.map(row => {
      const snapshot = JSON.parse(row.snapshot), stale = this.now() - row.last_seen > 90_000;
      const actions = row.state === 'pending' ? `<label>添加到面板 <select name="board">${(presentation.boards || []).map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select></label><button name="action" value="accept" ${stale ? 'disabled' : ''}>添加资源和卡片</button><button name="action" value="ignore">忽略</button>` : (row.state === 'ignored' || !row.resource_id) ? '<button name="action" value="reconsider">重新考虑</button>' : '<a href="/">查看面板</a>';
      return `<article class="push-notification"><h2>${esc(row.name)}</h2><p>${esc(snapshot.host.os)} · ${esc(snapshot.host.architecture)} · ${esc(snapshot.agentVersion || '未知版本')}</p><p>${esc(row.agent_url)}</p><p>${row.state === 'pending' ? '发现新服务器，等待你选择' : row.state === 'accepted' ? '已接入，指标主动上报' : '已忽略，不生成资源或卡片'}${stale ? ' · 等待新上报' : ''}</p><small>最后上报：${esc(new Date(row.last_seen).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }))}</small><form method="post" action="/notifications"><input type="hidden" name="id" value="${esc(row.id)}">${actions}</form></article>`;
    }).join('');
    html(error ? 409 : 200, nativePage('通知', '新发现的服务器先在这里确认。添加后才生成资源和卡片；忽略不会接入监控。', `${error ? `<p role="alert">${esc(error)}</p>` : ''}${cards || '<p>暂无新发现的服务器。</p>'}`, { ...presentation, authenticated: true, current: 'notifications' }));
    return true;
  }
}
