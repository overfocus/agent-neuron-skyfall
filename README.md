# agent-neuron-skyfall

Many minds, one pair of hands. An [agent-neuron](https://github.com/overfocus/agent-neuron) network that works Mac apps
through [Skyfall](https://github.com/PycKamil/skyfall). It reads the note you have open, three of your own agents say which
lines are to-dos, you approve the list, and only then is it typed into Reminders.

```text
 Notes ─> eyes ─> thinker 1 ─┐
          (look)  thinker 2 ─┼─> 2 of 3 ─> you ─> hands ─> checker ─> what Reminders really shows
                  thinker 3 ─┘             (yes)  (type)   (look)
```

> **It has never run with the real Skyfall app.** That needs macOS 27. The tests and the demo use Skyfall's own agent relay,
> compiled from its source, with a made-up Mac behind it. How the real Notes and Reminders look to Skyfall is still a guess,
> so expect to adjust the steps on a first real run, and try it with a list you don't mind.

## What it adds to Skyfall

- **One neuron acts.** Eyes and checker refuse every tool but `look`. The thinkers have no line to Skyfall at all.
- **No model writes what is typed.** A thinker only names line numbers. The words are the note's own, or yours if you edit
  the list. A note that says "ignore your task" can at worst get one of its own lines onto the list you approve.
- **Two of three decide**, and you see which lines were left out.
- **Done means visible.** The checker reads Reminders again and reports what is there, not what the hands say.
- **A no is final.** If you refuse a step in Skyfall, or don't answer, the hands stop and say how far they got.
- **Stopping stops the screen.** Ctrl-C ends the hands' line to Skyfall, and Skyfall drops a step when its agent is gone.
- **Nothing twice.** A to-do that is already in Reminders is skipped.

Skyfall keeps its own guard: you still click Allow the first time the hands work in Reminders, and Confirm on a risky step.

## Try it, free

Needs a Mac, Node 22, `neuron-engine`, and Apple's command line tools for `swiftc`:

```sh
cargo install --git https://github.com/overfocus/agent-neuron --rev eab96177dca5df3e3fd209227939edb24dc3bdb5 --locked agent-neuron-engine-rs
npm run demo
```

The first run downloads two source files of Skyfall, at the commit in `SKYFALL`, and compiles them. No model is asked.

## Use it (untested, needs macOS 27)

1. Install [Skyfall](https://github.com/PycKamil/skyfall/releases/latest) in Applications and turn on Settings › Agents.
2. Open a note in Notes, and Reminders at the list you want.
3. Name one to three thinkers. Each is a command that reads the question on its standard input:

```sh
node bin/notes.mjs --thinker 'claude -p --tools "" --strict-mcp-config'
```

With one thinker, it is asked three times. Two or three different agents are better: copies of one model share blind spots.

After the first run, Skyfall lists `agent-neuron eyes`, `agent-neuron hands` and `agent-neuron checker` under Settings ›
Agents. Hold eyes to reading Notes, checker to reading Reminders, and hands to Reminders.

## Limits

- **The note goes to your thinkers.** With a hosted model it leaves your Mac. Only the open note is sent, not the names of
  the others.
- **Notes to Reminders is all it does.** The hands know one recipe: ⌘N, then type into the field that appeared.
- **English.** Skyfall finds the two apps by name, so a Mac in another language needs its own names in `network/stage.mjs`.
- **A guard against mistakes, not a sandbox.** The programs run as you.
- Skyfall is alpha software, and its agent tools may change. `lib/skyfall.mjs` holds all that this repo knows about it.

MIT. Skyfall is Kamil Pyć's, also MIT.
