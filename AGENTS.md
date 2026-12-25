# agent-neuron-skyfall

A Mac-only network that works apps through Skyfall. Read [README.md](README.md) first.

- Run `npm run check` before you finish. It needs `neuron-engine`, `swiftc`, and the network once. No model, no money, and it touches no real app.
- Everything about Skyfall stays in `lib/skyfall.mjs`. When you move the commit in `SKYFALL`, read its `AgentRelay.swift`, `AgentTask.swift` and `WindowText.swift` again, and `test/mac.mjs` with them.
- **Only `hands` acts**, and it gets only the person's words. Don't route anything to it except from `you`.
- A thinker names lines. Don't let one write the words that are typed.
- Never say it works with the real app before it has. `test/mac.mjs` is a guess at one.
- Use made-up data in tests and examples.
- The picture is drawn by `node scripts/picture.mjs` (needs Chrome). Change it with the network, never by hand.
