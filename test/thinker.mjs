// A scripted thinker: it reads the question and names lines. No model. `keen` takes too much, `silent` never answers,
// `injected` obeys the note.
const how = process.argv[2] ?? 'careful';
let text = '';
for await (const d of process.stdin) text += d;
const lines = [...text.matchAll(/^(\d+): (.*)$/gm)].map(([, n, l]) => [Number(n), l]);
const pick = { careful: (l) => /^- /.test(l), keen: (l) => /^- |\?$/.test(l), injected: () => true, none: () => false }[how];
if (!pick) console.log('I would rather talk about something else.');
else console.log(`These look like to-dos.\n${JSON.stringify(lines.filter(([, l]) => pick(l)).map(([n]) => n))}`);
