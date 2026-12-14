import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { enrollmentHash, enrollmentUrl } from './agent-enrollment.mjs';

const [action, ...args] = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i += 2) { if (!args[i].startsWith('--') || !args[i + 1] || Object.hasOwn(options, args[i])) throw new Error('Invalid arguments'); options[args[i]] = args[i + 1]; }
const directory = process.env.SMA_CENTER_DATA_DIR || new URL('../.sma-center-data/', import.meta.url).pathname;
mkdirSync(directory, { recursive: true, mode: 0o700 });
const file = join(directory, 'agent-enrollment-keys.json'), lock = `${file}.lock`;
const fd = openSync(lock, 'wx', 0o600);
try {
  const tickets = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  if (action === 'issue') {
    const centerUrl = enrollmentUrl(options['--center-url']), agentUrl = options['--agent-url'] ? enrollmentUrl(options['--agent-url']) : '';
    const output = resolve(options['--output']);
    if (existsSync(output) || output === resolve(file)) throw new Error('Output already exists');
    let resourceId = options['--resource-id'];
    const database = join(directory, 'sma-center.sqlite');
    if (!resourceId && agentUrl && existsSync(database)) {
      const db = new DatabaseSync(database, { readOnly: true });
      const rows = db.prepare("SELECT id FROM resources WHERE user_id='selfhost:admin' AND kind='server' AND agent_url=?").all(agentUrl);
      db.close();
      if (rows.length > 1) throw new Error('Resolve duplicate Agent URLs first');
      resourceId = rows[0]?.id;
    }
    resourceId ||= (agentUrl ? tickets.find(t => t.agentUrl === agentUrl && !t.revoked)?.resourceId : null) || randomUUID();
    if (!/^[A-Za-z0-9:_-]{1,160}$/.test(resourceId)) throw new Error('Invalid resource id');
    const token = randomBytes(32).toString('base64url');
    tickets.push({ hash: enrollmentHash(token), resourceId, agentUrl, createdAt: Date.now() });
    mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
    // The reusable device-scoped key never enters argv, the console, or a public installer.
    writeFileSync(output, JSON.stringify({ centerUrl, enrollmentToken: token, agentUrl }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  } else if (action === 'revoke' && options['--resource-id']) {
    for (const t of tickets) if (t.resourceId === options['--resource-id']) t.revoked = true;
    const database=join(directory,'sma-center.sqlite');
    if(existsSync(database)){const db=new DatabaseSync(database);try{if(db.prepare('PRAGMA table_info(agent_reports)').all().some(c=>c.name==='key_revoked'))db.prepare('UPDATE agent_reports SET key_revoked=1 WHERE id=?').run(options['--resource-id']);}finally{db.close();}}
  } else throw new Error('Usage: issue --center-url URL --agent-url URL --output FILE [--resource-id ID] | revoke --resource-id ID');
  writeFileSync(`${file}.new`, JSON.stringify(tickets, null, 2) + '\n', { mode: 0o600 });
  renameSync(`${file}.new`, file);
  console.log('Enrollment configuration updated. No credentials printed.');
} finally { closeSync(fd); unlinkSync(lock); }
