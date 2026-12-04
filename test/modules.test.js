// Tous les modules du jeu se chargent (syntaxe) : main.js n'est importé par aucun autre test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : [];
});

test('syntaxe : node --check passe sur tous les modules de src/', () => {
  const files = walk(fileURLToPath(new URL('../src', import.meta.url)));
  assert.ok(files.length > 40, `${files.length} modules`);
  const bad = [];
  for (const f of files) {
    try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch { bad.push(f); }
  }
  assert.deepEqual(bad, []);
});
