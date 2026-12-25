// All this repo knows about Skyfall's agent interface, read from its source at the commit in SKYFALL
// (swift/Sources/SkyfallSession/AgentRelay.swift, and SkyfallCore/WindowText.swift for what `look` returns).
//
// One Skyfall object is one agent: a process of its own (`Skyfall --mcp`) for as long as it is needed. Skyfall keeps the
// ids of controls and the apps the person allowed only until that process ends, and a step stops when it ends.
import { spawn } from 'node:child_process';
import readline from 'node:readline';

const APP = '/Applications/Skyfall.app/Contents/MacOS/Skyfall';
/** SKYFALL_MCP is a JSON array: another command that speaks for Skyfall, as in the tests. */
export const command = () => (process.env.SKYFALL_MCP ? JSON.parse(process.env.SKYFALL_MCP) : [APP, '--mcp']);

export class Skyfall {
  #child;
  #open = new Map(); // id -> { resolve, reject }
  #next = 0;
  #ready;
  #tools;

  /** `tools` is all this one may use. Skyfall's own limits go by `name`: Settings › Agents. */
  constructor(name, tools) {
    this.#tools = new Set(tools);
    const [bin, ...args] = command();
    // Not detached: when the engine kills this neuron's group, the step on the screen stops too.
    this.#child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'ignore'] });
    const over = (why) => {
      for (const { reject } of this.#open.values()) reject(new Error(why));
      this.#open.clear();
      this.#child = null;
    };
    this.#child.on('error', (e) => over(e.code === 'ENOENT' ? 'Skyfall is not installed (it needs macOS 27): see the README' : e.message));
    this.#child.on('close', () => over('Skyfall ended'));
    this.#child.stdin.on('error', () => {}); // `close` says so
    readline.createInterface({ input: this.#child.stdout }).on('line', (line) => {
      const m = JSON.parse(line);
      const call = this.#open.get(m.id);
      this.#open.delete(m.id);
      if (m.error) call?.reject(new Error(`Skyfall: ${m.error.message}`));
      else call?.resolve(m.result);
    });
    this.#ready = this.#ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name, version: '0' } })
      .then(() => this.#send({ method: 'notifications/initialized' }));
    this.#ready.catch(() => {}); // the first `use` says it
  }

  #send(m) {
    this.#child?.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
  }

  #ask(method, params) {
    if (!this.#child) return Promise.reject(new Error('Skyfall ended'));
    const id = ++this.#next;
    return new Promise((resolve, reject) => {
      this.#open.set(id, { resolve, reject });
      this.#send({ id, method, params });
    });
  }

  /** One step. Skyfall may wait for the person's click. What it refuses is an error, in its own words. */
  async use(tool, args = {}, { signal, busyMs = 2000 } = {}) {
    if (!this.#tools.has(tool)) throw new Error(`this neuron may not ${tool}`);
    await this.#ready;
    for (let tries = 0; ; tries++) {
      signal?.throwIfAborted();
      const r = await this.#ask('tools/call', { name: tool, arguments: args });
      const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
      if (!r.isError) return text;
      // Someone else's step is on the screen. Nothing was done, so asking again is safe. Any other no is final.
      if (!/^Skyfall is busy with another request/.test(text) || tries === 5) throw new Error(text);
      await new Promise((go) => setTimeout(go, busyMs));
    }
  }

  close() {
    this.#child?.stdin.end();
    this.#child?.kill('SIGTERM');
  }
}

// Every control a `look` names has an id. A line of a note that starts with a dash has none.
const CONTROL = /^- \[(e\d+)\] ([a-z ]+?) “(.*?)”(?:: “(.*)”)?((?: \([^()]*\))*)$/;

/** A window as `look` tells it: { app, window, items }, each item a control { id, role, name, value } or { text }. */
export function reading(listing) {
  const lines = listing.split('\n');
  const said = (word) => lines.find((l) => l.startsWith(`${word}: `))?.slice(word.length + 2) ?? '';
  // Before this line come Skyfall's own words, which can repeat what was looked for.
  const from = lines.findIndex((l) => l === 'Content (controls start with a dash):' || /^Around “.*”:$/.test(l));
  const items = from < 0 ? [] : lines.slice(from + 1).map((l) => {
    const c = CONTROL.exec(l);
    return c ? { id: c[1], role: c[2], name: c[3], value: c[4] } : { text: l };
  });
  return { app: said('App'), window: said('Window'), items };
}

/** The words in the window's text area, line by line: the open note, and not the names of the others beside it. */
export function writing({ items }) {
  const at = items.findIndex((i) => i.role === 'text area');
  if (at < 0) return null;
  const area = items[at];
  if (area.value) return [area.value];
  const end = items.findIndex((i, n) => n > at && i.role);
  const lines = items.slice(at + 1, end < 0 ? undefined : end).map((i) => i.text);
  // A short note without a name of its own is called by what is in it.
  return lines.length ? lines : area.name && area.name !== 'unnamed' ? [area.name] : [];
}

/** Whether the window shows exactly these words. Skyfall cuts a long name, never a value. */
export const shows = ({ items }, words) =>
  items.some((i) => i.text === words || i.value === words || i.name === words || (i.name?.length >= 40 && words.startsWith(i.name)));
