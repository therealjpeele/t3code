# SLIDE

SLIDE is a private fork of T3 Code built around one idea: **a workspace is a folder that explains
itself.** Several AIs (Claude, Codex, Gemini) work in the same folder, one stage each. They never
talk to each other; everything one AI hands to the next is written in files. You review every
stage before the next one starts.

This folder holds everything SLIDE adds. The rest of the repository is T3 Code, kept as close to
the original as possible so its improvements can still be pulled in.

An unofficial fork based on the T3 Code source code. Not affiliated with T3 Tools, Inc.

## Start SLIDE (Mac)

You need: Git, and the AI tools you want to use, signed in with your own plans:
[Claude Code](https://docs.anthropic.com/en/docs/claude-code) (Claude Pro),
[Codex](https://developers.openai.com/codex/cli) (ChatGPT Plus), and optionally Google's
Antigravity (Google AI Plus).

In Terminal, from this repository's folder:

```sh
slide/slide.sh start
```

The first start installs what SLIDE needs, which takes a few minutes. It then prints a pairing
link; open it in your browser. Keep that Terminal window open while you use SLIDE.

SLIDE keeps its data in `~/.slide`, so it never touches a real T3 Code install.

## Make and run a workspace

In a second Terminal window:

```sh
slide/slide.sh new ~/Workspaces/my-idea     # copy the starter workspace
# describe the idea in stages/01-plan/CONTEXT.md, pick AIs in _config/models.md
slide/slide.sh run ~/Workspaces/my-idea     # run it
```

Anything that needs you shows at the top of SLIDE's side list, in orange:

- **Needs approval** or **Needs your input**: an AI wants your OK (for example, to run a
  command) or has a question. Click it to open that AI's chat, where you answer.
- **Workflow question waits for you**: a stage is done and waits for your review. Click it to
  open the review card.

A stage that is still working shows there too, with the AI that runs it.

Each review card starts with a **stage board**: every stage, the AI and model that runs it, and
whether it is approved, waiting for your review, or not started. Below it are what the AI says it
did and the files it made. Then pick:

- **Approve**: hand its output to the next stage. You can edit its files first.
- **Send back**: run the stage again with your note.
- **Stop**: end the run. Nothing is deleted.

You can also open the stage's chat from the run to watch the AI work.

## A workspace

```
IDENTITY.md          What this workspace is. Every AI reads it first.
CONTEXT.md           Which stage does what.
_config/
  conventions.md     Rules every stage follows.
  models.md          Which AI runs each stage.
stages/
  01-plan/
    CONTEXT.md       The stage's instructions and what it must produce.
    output/          What the stage made, ending with handoff.md.
  02-make/
    ...
```

Add a stage by adding a numbered folder with a `CONTEXT.md` and a row in `models.md`. Stages run
in number order. SLIDE adds small `CLAUDE.md`, `AGENTS.md` and `GEMINI.md` files that point every
AI at `IDENTITY.md`, and keeps the folder under Git so T3 Code's undo points work.

## What is in this folder

- `workflows/slide-workspace.ts`: the engine. A T3 Code workflow that reads any workspace and
  runs its stages with a review between each.
- `starter-workspace/`: the folder `new` copies.
- `skills/slide-workspace/`: teaches any AI how to work in a workspace outside a run.
- `slide.sh`: the start, new and run commands.
