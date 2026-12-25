// One run of the network, from the open note to what Reminders shows.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seat, state } from './desk.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const NETWORK = join(ROOT, 'network', 'notes.network.json');

export function engine() {
  const places = [process.env.NEURON_ENGINE, ...(process.env.PATH ?? '').split(delimiter).filter(Boolean).map((d) => join(d, 'neuron-engine'))];
  const bin = places.find((p) => p && existsSync(p));
  if (!bin) throw new Error('neuron-engine is not installed: see the README, or set NEURON_ENGINE');
  return bin;
}

/**
 * { ok, items, problem? } from the checker, or { no: true } when the person said no.
 * `desk(url)` is called when the list waits for the person; `signal` stops the run, and the step on the screen with it.
 */
export async function run({ thinkers, desk = () => {}, signal, env = process.env }) {
  const dir = mkdtempSync(join(tmpdir(), 'notes-'));
  try {
    const inputs = join(dir, 'inputs.jsonl');
    const result = join(dir, 'result.json');
    writeFileSync(inputs, `${JSON.stringify({ at: 0, source: 'start', payload: { thinkers } })}\n`);
    const child = spawn(engine(), ['run', NETWORK, '--inputs', inputs, '--result', result], { cwd: dirname(NETWORK), env, stdio: ['ignore', 'ignore', 'pipe'] });
    const stop = () => child.kill('SIGTERM');
    signal?.addEventListener('abort', stop, { once: true });
    if (signal?.aborted) stop();
    let log = '';
    child.stderr.setEncoding('utf8').on('data', (d) => (log += d));
    let over = false;
    const ended = new Promise((done, fail) => child.on('close', done).on('error', fail)).finally(() => (over = true));
    // The page is there from the start. The person is called when there is something to answer.
    const call = async () => {
      for (; !over; await new Promise((r) => setTimeout(r, 100))) {
        const url = /^desk: (\S+)\n/m.exec(log)?.[1];
        if (url && (await state(seat(url)))?.items?.some((i) => i.status === 'waiting')) return desk(url);
      }
    };
    try {
      await Promise.all([ended, call()]);
    } finally {
      if (!over) stop(); // `desk` failed: nothing goes on without the person
      await ended.catch(() => {});
    }
    signal?.removeEventListener('abort', stop);
    if (signal?.aborted) throw new Error('stopped');
    if (!existsSync(result)) throw new Error(`the network did not run: ${log.trim().split('\n').at(-1)}`);
    const [trace] = JSON.parse(readFileSync(result, 'utf8')).traces;
    const [failure] = trace.failures;
    if (failure) throw new Error(`${failure.neuron}: ${failure.message ?? failure.code}`);
    return trace.answers.find((a) => a.neuron === 'checker')?.payload ?? { no: true };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function report({ no, ok, items, problem }) {
  if (no) return 'You said no. Reminders was not touched.';
  if (!items.length) return 'The thinkers found no to-dos in this note. Reminders was not touched.';
  const lines = items.map((i) => `${i.there ? '✓' : '✗'} ${i.words}${i.there ? (i.said === 'already there' ? ' (already there)' : '') : i.said === 'added' ? ' (the hands say they added it, but Reminders does not show it)' : ' (not added)'}`);
  if (problem) lines.push('', `Stopped early: ${problem}`);
  lines.push('', ok ? 'All of it is in Reminders.' : 'Not all of it is in Reminders.');
  return lines.join('\n');
}
