'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../public/js/lineup-image.js');

function game({ size, joined, phase = 'upcoming' }) {
  return { playersPerTeam: size, phase, teams: { A: Array.from({ length: joined }, (_, id) => ({ id })), B: [] } };
}

test('the lineup picture asks for players only while there is time to join', async () => {
  const { headline } = await load();
  assert.deepEqual(headline(game({ size: 8, joined: 5 }), 'A'), { text: 'We need 3 more', recruiting: true });
  assert.deepEqual(headline(game({ size: 8, joined: 5 }), 'B'), { text: 'We need 8 more', recruiting: true });
  assert.deepEqual(headline(game({ size: 8, joined: 5, phase: 'completed' }), 'A'), { text: 'Team A lineup', recruiting: false });
});

test('the lineup picture announces a full team', async () => {
  const { headline } = await load();
  assert.equal(headline(game({ size: 11, joined: 11 }), 'A').text, 'Starting XI');
  assert.equal(headline(game({ size: 8, joined: 8 }), 'A').text, 'Starting 8');
  assert.equal(headline(game({ size: 3, joined: 3, phase: 'completed' }), 'A').text, 'Starting 3');
});

test('the lineup picture gives the real date, even for a game today', async () => {
  const { kickoffLabel } = await load();
  const now = new Date();
  const label = kickoffLabel(now.toISOString());
  assert.doesNotMatch(label, /today/i);
  assert.match(label, new RegExp(`\\b${now.getDate()}\\b`));
});

test('names starting with an emoji are not cut in half', async () => {
  const { initials } = await import('../public/js/ui.js');
  const { shortName } = await import('../public/js/lineup.js');
  assert.equal(initials('🔥 Blaze'), '🔥B');
  assert.equal(shortName('Sam ⚽🔥'), 'Sam ⚽.');
  assert.equal(shortName('Sam 🔥'), 'Sam 🔥.');
  assert.equal(shortName('Alex Rivera'), 'Alex R.');
});
