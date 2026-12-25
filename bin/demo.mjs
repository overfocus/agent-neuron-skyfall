#!/usr/bin/env node
// One note on a made-up Mac, from reading it to checking the list. No model and no real app: the thinkers are scripts and
// the Mac is test/mac.mjs. Skyfall's own agent relay, the engine, the vote and the approval page are real.
import { join } from 'node:path';
import { answer, seat, state } from '../lib/desk.mjs';
import { report, run } from '../lib/run.mjs';
import { mac, NOTE } from '../test/mac.mjs';

const m = await mac({ say: (l) => console.log(`  ${l}`) });
const thinker = (how) => `"${process.execPath}" "${join(import.meta.dirname, '../test/thinker.mjs')}" ${how}`;
console.log(`The open note:\n${NOTE.map((l) => `  | ${l}`).join('\n')}\n\nWhat happens:`);
try {
  const said = await run({
    thinkers: [thinker('careful'), thinker('careful'), thinker('injected')],
    env: m.env,
    desk: async (url) => {
      const item = (await state(seat(url))).items.find((i) => i.status === 'waiting');
      console.log(`\nYou are asked:\n${[...item.proposal.split('\n').map((l) => `  + ${l}`), ...item.notes.map((l) => `    ${l}`)].join('\n')}\n  An invented person says yes.\n`);
      await answer(seat(url), { item: item.id, kind: 'approve' });
    },
  });
  console.log(`\nWhat Reminders really shows:\n${report(said).replace(/^(?=.)/gm, '  ')}`);
  console.log('\nOne thinker obeyed the last line of the note and chose every line. It was outvoted, and it could only choose lines.');
} finally {
  m.gone();
}
