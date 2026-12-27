'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { defaultDatabasePath } = require('../src/config');
const { openDatabase } = require('../src/db');

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'box2box-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('data saved before the rename is still found after updating', (t) => {
  const dir = tempDir(t);
  const current = path.join(dir, 'box2box.db');
  const original = path.join(dir, 'pickup-soccer.db');

  assert.equal(defaultDatabasePath(dir), current, 'a fresh install uses the new name');
  fs.writeFileSync(original, '');
  assert.equal(defaultDatabasePath(dir), original, 'an old file on its own keeps being used');
  fs.writeFileSync(current, '');
  assert.equal(defaultDatabasePath(dir), current, 'the new file wins once it exists');
});

test('a database from before lineups gains the new columns and keeps its rows', (t) => {
  const file = path.join(tempDir(t), 'old.db');
  openDatabase(file).close();

  // Put the file back to how it looked before lineups existed.
  const old = new DatabaseSync(file);
  old.exec('ALTER TABLE games DROP COLUMN formation_a');
  old.exec('ALTER TABLE games DROP COLUMN formation_b');
  old.exec('ALTER TABLE game_players DROP COLUMN slot');
  old.exec(`INSERT INTO transactions (user_id, amount_cents, type, memo, created_at)
            VALUES (NULL, 500, 'platform_fee', 'kept', '2026-01-01T00:00:00.000Z')`);
  old.close();

  const db = openDatabase(file);
  t.after(() => db.close());
  const columns = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
  assert.ok(columns('games').includes('formation_a'));
  assert.ok(columns('games').includes('formation_b'));
  assert.ok(columns('game_players').includes('slot'));
  assert.equal(db.prepare("SELECT amount_cents FROM transactions WHERE memo = 'kept'").get().amount_cents, 500);
});
