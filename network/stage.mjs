#!/usr/bin/env node
// One neuron of notes.network.json: `node stage.mjs <stage>`. Every route is here; what Skyfall says is lib/skyfall.mjs's,
// and the words of the list are lib/list.mjs's.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agreed, approved, picked, question } from '../lib/list.mjs';
import { Skyfall, reading, shows, writing } from '../lib/skyfall.mjs';
import { exec } from './exec.mjs';
import { serve } from './serve.mjs';

const FROM = 'Notes';
const TO = 'Reminders';
const FIELDS = new Set(['text field', 'text area']);

let mac;
/** This neuron's own line to Skyfall, kept open while it runs. One that broke is not used again. */
async function step(name, tools, tool, args, signal) {
  mac ??= new Skyfall(`agent-neuron ${name}`, tools);
  try {
    return await mac.use(tool, args, { signal });
  } catch (e) {
    if (/^Skyfall (ended|is not installed)/.test(e.message)) mac = undefined;
    throw e;
  }
}

/** Whether Reminders shows these words. `find` reaches what a long list leaves out. */
const listed = async (name, tools, words, signal) => shows(reading(await step(name, tools, 'look', { app: TO, find: words }, signal)), words);

const STAGES = {
  async eyes({ thinkers }, { signal }) {
    const note = reading(await step('eyes', ['look'], 'look', { app: FROM }, signal));
    const lines = writing(note)?.map((l) => l.trim()).filter(Boolean);
    if (!lines) throw new Error(`no note is open in ${FROM}`);
    if (!lines.length) throw new Error('the open note is empty');
    return { payload: { lines, thinkers } };
  },

  async thinker({ lines, thinkers }, { neuron, signal }) {
    const seat = Number(neuron.split('-').at(-1));
    const by = `thinker ${seat + 1}`;
    // An empty folder: a thinker that can use tools finds no project there.
    const cwd = mkdtempSync(join(tmpdir(), 'thinker-'));
    try {
      const r = await exec(['sh', '-c', thinkers[seat % thinkers.length]], { cwd, ms: 280_000, signal, input: question(lines) });
      const picks = r.ok ? picked(r.out, lines.length) : null;
      return { payload: { lines, vote: { by, picks, ...(!picks && { why: r.why || 'no list of lines at the end' }) } } };
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  },

  agree(_, { inputs }) {
    const { items, notes, problem } = agreed(inputs[0].lines, inputs.map((i) => i.vote).sort((a, b) => a.by.localeCompare(b.by)));
    if (problem) throw new Error(problem);
    if (!items.length) return { payload: { wanted: [] }, to: ['checker'] };
    return { payload: { title: `${items.length} to-do${items.length === 1 ? '' : 's'} for ${TO}`, draft: '', proposal: items.join('\n'), notes }, to: ['you'] };
  },

  /** Gets the person's words and nothing else. It stops at the first no, and says what it had done by then. */
  async hands(text, { signal }) {
    const wanted = approved(text);
    const did = { wanted, added: [], had: [] };
    const tools = ['open', 'look', 'press', 'type'];
    const use = (tool, args) => step('hands', tools, tool, args, signal);
    try {
      await use('open', { app: TO });
      for (const words of wanted) {
        if (await listed('hands', tools, words, signal)) {
          did.had.push(words);
          continue;
        }
        const before = new Set(reading(await use('look', { app: TO })).items.map((i) => i.id));
        await use('press', { keys: 'cmd+n' });
        // The new reminder is the field that was not there before. Without one, nothing is typed anywhere.
        const fresh = reading(await use('look', { app: TO })).items.filter((i) => FIELDS.has(i.role) && i.id && !before.has(i.id));
        if (fresh.length !== 1) throw new Error(`cmd+N made ${fresh.length} new fields in ${TO}, not one, so nothing was typed`);
        await use('type', { id: fresh[0].id, text: words });
        did.added.push(words);
      }
    } catch (e) {
      did.problem = e.message;
    }
    return { payload: did };
  },

  /** Believes the screen and not the hands. */
  async checker({ wanted, added = [], had = [], problem }, { signal }) {
    const items = [];
    for (const words of wanted) items.push({ words, there: await listed('checker', ['look'], words, signal), said: added.includes(words) ? 'added' : had.includes(words) ? 'already there' : 'not added' });
    return { payload: { ok: !problem && items.every((i) => i.there), items, ...(problem && { problem }) } };
  },
};

const stage = STAGES[process.argv[2]];
if (!stage) {
  console.error(`stage.mjs: no stage ${process.argv[2]}`);
  process.exit(2);
}
serve((payload, inputs, call) => stage(payload, { ...call, inputs }), () => mac?.close());
