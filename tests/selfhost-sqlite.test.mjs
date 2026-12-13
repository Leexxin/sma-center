import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.SMA_CENTER_DATA_DIR = mkdtempSync(join(tmpdir(), 'sma-center-sqlite-test-'));
const { env: { DB } } = await import('../deploy/sqlite-env.mjs');

test('all schema migrations are applied exactly once', async () => {
  const rows = await DB.prepare('SELECT name FROM sma_center_migrations').all();
  assert.deepEqual(rows.results.map(r=>r.name).sort(),readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort());
  const tables = await DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  for (const name of ['resources', 'users', 'user_preferences', 'agent_credentials', 'card_definitions', 'card_states', 'database_credentials']) assert.ok(tables.results.some(r => r.name === name));
});
test('a failing batch rolls back all writes', async () => {
  await DB.exec('CREATE TABLE test_atomic (id TEXT PRIMARY KEY)');
  await assert.rejects(DB.batch([
    DB.prepare('INSERT INTO test_atomic VALUES (?)').bind('a'),
    DB.prepare('INSERT INTO test_atomic VALUES (?)').bind('a'),
  ]));
  assert.equal((await DB.prepare('SELECT * FROM test_atomic').all()).results.length, 0);
});
test('bindings, raw rows, first-column and parallel batches work', async () => {
  await Promise.all(['a', 'b'].map(id => DB.batch([DB.prepare('INSERT INTO test_atomic VALUES (?)').bind(id)])));
  assert.equal(await DB.prepare('SELECT id FROM test_atomic WHERE id=?').bind('a').first('id'), 'a');
  assert.deepEqual(await DB.prepare('SELECT id FROM test_atomic ORDER BY id').raw({ columnNames: true }), [['id'], ['a'], ['b']]);
});
test('legacy database migration keeps user data and does not replay migrations', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'sma-center-legacy-test-'));
  const legacy = new DatabaseSync(join(directory, 'atlas.sqlite'));
  legacy.exec('CREATE TABLE atlas_migrations (name TEXT PRIMARY KEY NOT NULL)');
  for (const name of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort()) {
    legacy.exec(readFileSync(join('drizzle', name), 'utf8'));
    legacy.prepare('INSERT INTO atlas_migrations VALUES (?)').run(name);
  }
  legacy.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run('existing-user', 'user@example.com', 'Existing user', 1, 2);
  legacy.close();
  const previous = process.env.SMA_CENTER_DATA_DIR;
  process.env.SMA_CENTER_DATA_DIR = directory;
  try {
    const migrated = (await import('../deploy/sqlite-env.mjs?legacy-migration')).env.DB;
    assert.equal(await migrated.prepare('SELECT display_name FROM users WHERE user_id=?').bind('existing-user').first('display_name'), 'Existing user');
    assert.equal((await migrated.prepare('SELECT * FROM sma_center_migrations').all()).results.length, readdirSync('drizzle').filter(n=>n.endsWith('.sql')).length);
    assert.ok(existsSync(join(directory, 'sma-center.sqlite')));
    assert.ok(!existsSync(join(directory, 'atlas.sqlite')));
  } finally { process.env.SMA_CENTER_DATA_DIR = previous; }
});

test('site icon upgrade preserves existing resource and credential rows', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'sma-icon-upgrade-'));
  const old = new DatabaseSync(join(directory, 'sma-center.sqlite'));
  old.exec('CREATE TABLE sma_center_migrations (name TEXT PRIMARY KEY NOT NULL)');
  for (const name of readdirSync('drizzle').filter(n => n.endsWith('.sql') && n < '0009').sort()) {
    old.exec(readFileSync(join('drizzle', name), 'utf8'));
    old.prepare('INSERT INTO sma_center_migrations VALUES (?)').run(name);
  }
  old.prepare("INSERT INTO resources (id,user_id,kind,name,url,created_at,updated_at) VALUES (?,?,?,?,?,?,?)").run('retained-site','owner','site','Retained','https://site.test',1,2);
  old.prepare('INSERT INTO agent_credentials VALUES (?,?,?,?,?,?)').run('retained-site','owner','fixture-ciphertext','fixture-iv',1,2);
  const beforeResource = old.prepare('SELECT * FROM resources').get();
  const beforeCredential = old.prepare('SELECT * FROM agent_credentials').get();
  old.close();
  const previous = process.env.SMA_CENTER_DATA_DIR;
  process.env.SMA_CENTER_DATA_DIR = directory;
  try {
    const {env:{DB:upgraded}} = await import('../deploy/sqlite-env.mjs?site-icon-upgrade');
    const row = await upgraded.prepare('SELECT * FROM resources').first();
    assert.equal(row.site_icon,'');
    assert.equal(row.site_icon_source, "");
    assert.equal(row.database_config, "{}");
    delete row.site_icon_source;
    delete row.database_config;
    delete row.site_icon;
    assert.deepEqual(row,{...beforeResource});
    assert.deepEqual(await upgraded.prepare('SELECT * FROM agent_credentials').first(),{...beforeCredential});
  } finally { process.env.SMA_CENTER_DATA_DIR = previous; }
});

test('automatic-registration migration preserves accepted reports and existing resources',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'sma-managed-upgrade-'));
 const old=new DatabaseSync(join(directory,'sma-center.sqlite'));
 old.exec('CREATE TABLE sma_center_migrations(name TEXT PRIMARY KEY NOT NULL)');
 for(const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')&&n<'0012').sort()){old.exec(readFileSync(join('drizzle',name),'utf8'));old.prepare('INSERT INTO sma_center_migrations VALUES (?)').run(name);}
 old.prepare("INSERT INTO resources(id,user_id,kind,name,url,created_at,updated_at) VALUES ('kept','owner','server','Retained server','http://192.0.2.82',1,2)").run();
 old.prepare("INSERT INTO agent_reports(id,user_id,name,agent_url,state,snapshot,last_seen,created_at,resource_id) VALUES ('kept','owner','Retained server','http://192.0.2.82','accepted','{}',1,1,'kept')").run();
 const before=old.prepare('SELECT * FROM agent_reports').get();old.close();
 const previous=process.env.SMA_CENTER_DATA_DIR;process.env.SMA_CENTER_DATA_DIR=directory;
 try{const upgraded=(await import('../deploy/sqlite-env.mjs?managed-upgrade')).env.DB;const row=await upgraded.prepare('SELECT * FROM agent_reports').first();assert.equal(row.report_key_hash,null);assert.equal(row.key_revoked,0);delete row.report_key_hash;delete row.key_revoked;assert.deepEqual(row,{...before});assert.equal(await upgraded.prepare('SELECT count(*) n FROM resources').first('n'),1);}finally{process.env.SMA_CENTER_DATA_DIR=previous;}
});
