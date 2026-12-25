// The program an agent talks to, `Skyfall --mcp`, built from Skyfall's own two files at the commit in SKYFALL.
// They need no macOS 27: only the app behind them does.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PIN = readFileSync(join(ROOT, 'SKYFALL'), 'utf8').split('\n').find((l) => l && !l.startsWith('#'));

export async function relay() {
  const dir = join(ROOT, '.skyfall-src', PIN);
  const bin = join(dir, 'relay');
  if (existsSync(bin)) return bin;
  mkdirSync(dir, { recursive: true });
  const files = [join(ROOT, 'test/relay.swift')];
  for (const name of ['AgentRelay.swift', 'AgentLink.swift']) {
    const r = await fetch(`https://raw.githubusercontent.com/PycKamil/skyfall/${PIN}/swift/Sources/SkyfallSession/${name}`);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    writeFileSync(join(dir, name), await r.text());
    files.push(join(dir, name));
  }
  // swiftc takes top-level code from main.swift only.
  writeFileSync(join(dir, 'main.swift'), readFileSync(files.shift()));
  const made = `${bin}.${process.pid}`;
  const r = spawnSync('swiftc', ['-O', '-o', made, join(dir, 'main.swift'), ...files], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`swiftc: ${r.error?.message ?? r.stderr}`);
  renameSync(made, bin);
  return bin;
}
