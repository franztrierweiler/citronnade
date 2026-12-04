import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';

test('version : une seule constante, V2.1, rappelée dans CLAUDE.md', () => {
  assert.equal(VERSION, 'V2.1');
  assert.match(readFileSync(new URL('../CLAUDE.md', import.meta.url), 'utf8'), /VERSION.*V2.1/);
});
