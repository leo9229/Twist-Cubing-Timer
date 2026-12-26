import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('Timer/index.html','utf8');
const online=fs.readFileSync('Timer/online.js','utf8');
const backend=fs.readFileSync('netlify/functions/battle.mjs','utf8');
const migration=fs.readFileSync('netlify/database/migrations/20261226210000_battle_queue.sql','utf8');
for(const match of html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)){
 if(!match[1].includes('src=')&&match[2].trim())new Function(match[2]);
}
assert.match(html,/data-view="club">Battle<\\/button>/);
assert.match(online,/function quickMatch\(/);
assert.match(online,/\.netlify\/functions\/battle/);
assert.match(online,/function cancelMatch\(/);
assert.match(online,/openAccount\(/);
assert.match(backend,/pg_advisory_xact_lock/);
assert.match(backend,/twist_battle_queue/);
assert.match(backend,/\['regular','smart'\]/);
assert.match(migration,/CREATE TABLE IF NOT EXISTS twist_battle_queue/);
console.log('PASS: Battle frontend, backend, and migration contract checks');
