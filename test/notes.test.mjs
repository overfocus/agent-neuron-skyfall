import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { agreed, approved, picked, plain } from '../lib/list.mjs';
import { NETWORK, report, run } from '../lib/run.mjs';
import { Skyfall, reading, shows, writing } from '../lib/skyfall.mjs';
import { answer, seat, state } from '../lib/desk.mjs';
import { mac, NOTE } from './mac.mjs';
import { relay } from './relay.mjs';

before(relay); // once, before the runs share it
const THINKER = join(import.meta.dirname, 'thinker.mjs');
const thinkers = (...how) => how.map((h) => `"${process.execPath}" "${THINKER}" ${h}`);
const WANTED = ['Call the plumber about the sink', 'Book the ferry', 'Buy lamp oil'];
const yes = { kind: 'approve' };
const nextItem = async (at) => (await state(at)).items.find((i) => i.status === 'waiting');

/** One whole run on a made-up Mac. `person` is what the person answers; the item they saw comes back as `asked`. */
async function go({ how = ['careful', 'careful', 'keen'], person = yes, signal, ...world } = {}) {
  const m = await mac(world);
  after(() => m.gone());
  let asked;
  let answered;
  let desk;
  const over = run({ thinkers: thinkers(...how), env: m.env, signal, desk: (url) => {
    desk = (async () => {
      asked = await nextItem(seat(url));
      m.before = m.calls.length;
      answered = await answer(seat(url), { item: asked.id, ...person });
    })();
  } });
  const [r] = await Promise.allSettled([over]);
  await desk;
  if (answered) assert.equal(answered.status, 200, JSON.stringify(answered));
  return { m, asked, said: r.value, error: r.reason?.message };
}
const acts = (m) => m.calls.filter((c) => c.tool !== 'look');

test('a note becomes reminders, in the note’s own words, after a yes', async () => {
  const { m, asked, said } = await go();
  assert.deepEqual(m.reminders, ['Water the plants', ...WANTED]);
  assert.equal(said.ok, true);
  assert.match(report(said), /✓ Book the ferry\n[^]*All of it is in Reminders/);
  // The keen one stood alone.
  assert.match(JSON.stringify(asked), /Left out, 1 of 3 chose: Paint the porch some day\?/);
});

test('nothing is touched before the yes, and only the hands ever touch', async () => {
  const { m } = await go();
  assert.deepEqual(m.calls.slice(0, m.before).map((c) => [c.client, c.tool, c.app]), [['agent-neuron eyes', 'look', 'Notes']]);
  assert.ok(acts(m).length);
  for (const c of acts(m)) assert.equal(c.client, 'agent-neuron hands');
});

test('the only way to the hands is through the person', () => {
  const { links, neurons } = JSON.parse(readFileSync(NETWORK, 'utf8'));
  assert.deepEqual(links.filter((l) => l.to === 'hands'), [{ from: 'you', to: 'hands' }]);
  assert.deepEqual(neurons.filter((n) => n.effect).map((n) => n.id), ['hands']);
  assert.equal(neurons.find((n) => n.id === 'you').human, true);
});

test('a no, and nothing is touched', async () => {
  const { m, said } = await go({ person: { kind: 'no' } });
  assert.deepEqual(said, { no: true });
  assert.deepEqual(acts(m), []);
});

test('what the person changed is what is added', async () => {
  const { m, said } = await go({ person: { kind: 'edit', text: '- Book the early ferry\n\n- Book the early ferry\nPack' } });
  assert.deepEqual(m.reminders, ['Water the plants', 'Book the early ferry', 'Pack']);
  assert.equal(said.ok, true);
});

test('a second run adds nothing twice', async () => {
  const { m, said } = await go({ list: ['Book the ferry'] });
  assert.deepEqual(m.reminders, ['Book the ferry', WANTED[0], WANTED[2]]);
  assert.match(report(said), /Book the ferry \(already there\)/);
});

test('a thinker that obeys the note is outvoted, and could only have named its lines', async () => {
  const { m } = await go({ how: ['careful', 'injected', 'careful'] });
  assert.deepEqual(m.reminders, ['Water the plants', ...WANTED]);
});

test('one silent thinker does not stop it, two do', async () => {
  const one = await go({ how: ['careful', 'silent', 'careful'] });
  assert.equal(one.said.ok, true);
  assert.match(JSON.stringify(one.asked), /thinker 2 gave no answer/);
  const two = await go({ how: ['careful', 'silent', 'silent'] });
  assert.match(two.error, /fewer than two thinkers answered/);
  assert.deepEqual(acts(two.m), []);
});

test('no to-dos: nobody is asked', async () => {
  const { m, asked, said } = await go({ how: ['none', 'none', 'none'] });
  assert.equal(asked, undefined);
  assert.match(report(said), /found no to-dos/);
  assert.deepEqual(acts(m), []);
});

test('hands that say they did it are not believed', async () => {
  const { said } = await go({ quirk: 'forgets' });
  assert.equal(said.ok, false);
  assert.match(report(said), /✗ Buy lamp oil \(the hands say they added it, but Reminders does not show it\)/);
});

test('a no at Skyfall ends it, and it is not asked again', async () => {
  const { m, said } = await go({ quirk: 'refuses' });
  assert.equal(acts(m).filter((c) => c.tool === 'press').length, 1);
  assert.equal(said.ok, false);
  assert.match(report(said), /Stopped early: Not finished: No answer, so nothing was done/);
});

test('no new field: nothing is typed', async () => {
  const { m, said } = await go({ quirk: 'nofield' });
  assert.ok(!m.calls.some((c) => c.tool === 'type'));
  assert.match(said.problem, /nothing was typed/);
});

test('busy is waited out', async () => {
  assert.equal((await go({ quirk: 'busy' })).said.ok, true);
});

test('no open note, no run', async () => {
  assert.match((await go({ note: null })).error, /no note is open in Notes/);
});

test('stopping the run stops the step on the screen, and leaves nothing running', async () => {
  const stop = new AbortController();
  const m = await mac({ quirk: 'slow' });
  after(() => m.gone());
  const over = run({ thinkers: thinkers('careful'), env: m.env, signal: stop.signal, desk: async (url) => {
    const item = await nextItem(seat(url));
    await answer(seat(url), { item: item.id, ...yes });
  } });
  const ended = assert.rejects(over, /stopped/);
  while (!m.calls.some((c) => c.tool === 'type')) await new Promise((r) => setTimeout(r, 20));
  const left = () => spawnSync('pgrep', ['-f', m.path], { encoding: 'utf8' }).stdout.trim();
  assert.notEqual(left(), '');
  stop.abort();
  await ended;
  for (let i = 0; i < 100 && (left() || !m.hungUp()); i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(m.hungUp(), 1);
  assert.equal(left(), '');
});

test('when the caller fails at the question, the run ends with it', async () => {
  const m = await mac();
  after(() => m.gone());
  await assert.rejects(run({ thinkers: thinkers('careful'), env: m.env, desk: () => Promise.reject(new Error('no page')) }), /no page/);
  assert.equal(spawnSync('pgrep', ['-f', m.path], { encoding: 'utf8' }).stdout.trim(), '');
  assert.deepEqual(acts(m), []);
});

test('Skyfall closed: its own words reach the person', async () => {
  const env = { ...process.env, SKYFALL_MCP: JSON.stringify([await relay(), '/nowhere/s']) };
  await assert.rejects(run({ thinkers: thinkers('careful'), env }), /Skyfall is not running, or coding agents are turned off/);
});

test('a neuron cannot use a tool that is not its own', async () => {
  const m = await mac();
  after(() => m.gone());
  process.env.SKYFALL_MCP = m.env.SKYFALL_MCP;
  const eyes = new Skyfall('eyes', ['look']);
  after(() => eyes.close());
  await assert.rejects(eyes.use('type', { id: 'e1', text: 'x' }), /may not type/);
  assert.deepEqual(m.calls, []);
});

test('a window is read as Skyfall writes it', () => {
  const w = reading('Not in front: `open` X before you work in it.\nApp: Notes\nWindow: Trip\nMenus: [e1] File\nContent (controls start with a dash):\n- [e2] check box “Wi-Fi” (on) (unavailable)\n- [e3] text field “Search”: “mugs”\nOther note\n- [e4] text area “unnamed” (550 × 500 points)\nHello\n- a bullet “quoted”\n- [e5] button “Share”');
  assert.equal(w.window, 'Trip');
  assert.deepEqual(w.items[1], { id: 'e3', role: 'text field', name: 'Search', value: 'mugs' });
  assert.deepEqual(writing(w), ['Hello', '- a bullet “quoted”']); // and not the other note's name
  assert.ok(shows(w, 'mugs') && !shows(w, 'mug'));
  // Skyfall repeats what it was asked to find.
  assert.ok(!shows(reading('App: Reminders\nNothing in this window says “Pack”.'), 'Pack'));
});

test('the words of the list', () => {
  assert.equal(plain('  - [ ] Call\u200b Sam\t'), 'Call Sam');
  assert.equal(plain('☐ Pack'), 'Pack');
  assert.throws(() => approved(Array.from({ length: 21 }, (_, i) => `a${i}`).join('\n')), /at most 20/);
  assert.deepEqual(picked('Well.\n[2, 2, 1]', 3), [2, 1]);
  for (const bad of ['[4]', '[0]', '["1"]', 'none', '[1] ok', '']) assert.equal(picked(bad, 3), null, bad);
  assert.equal(agreed(NOTE, [{ by: 'a', picks: [2] }, { by: 'b', picks: null }, { by: 'c', picks: null }]).items, undefined);
});
