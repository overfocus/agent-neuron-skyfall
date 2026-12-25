#!/usr/bin/env node
// The to-dos of the open note, into Reminders: `notes.mjs --thinker "<command>" [--thinker ...]`.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { report, run } from '../lib/run.mjs';
import { command } from '../lib/skyfall.mjs';

const stop = new AbortController();
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => stop.abort());
try {
  const { values } = parseArgs({ options: { thinker: { type: 'string', multiple: true } } });
  if (!values.thinker?.length || values.thinker.length > 3) throw new Error('usage: notes.mjs --thinker "<command>" [--thinker "<command>"] [--thinker "<command>"]\nEach reads the question on its standard input. With fewer than three, one is asked more than once.');
  if (process.platform !== 'darwin') throw new Error('Skyfall works only on a Mac');
  if (!existsSync(command()[0])) throw new Error('Skyfall is not installed (it needs macOS 27): see the README');
  const said = await run({
    thinkers: values.thinker,
    signal: stop.signal,
    desk: (url) => {
      console.error(`The list waits for you: ${url}`);
      if (process.stderr.isTTY) spawn('open', [url], { stdio: 'ignore' }).on('error', () => {});
    },
  });
  console.log(report(said));
  if (said.ok === false) process.exitCode = 1;
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
