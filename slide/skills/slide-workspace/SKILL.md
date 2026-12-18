---
name: slide-workspace
description: Work inside a SLIDE (ICM) workspace, a folder with IDENTITY.md, CONTEXT.md, _config/ and stages/. Use when the current folder has those files, or when asked to create, change or run a SLIDE workspace or one of its stages.
---

# SLIDE workspaces

A SLIDE workspace is a folder that explains itself. Several AIs work in it, one stage each, and
they never talk to each other: the files are the only shared memory. A person reviews every
stage before the next one starts.

## Layout

```
IDENTITY.md              What this workspace is and where things live. Read first.
CONTEXT.md               Which stage does what, in order.
_config/                 Rules every stage follows.
  models.md              Which AI runs each stage: | 01-plan | claude | optional model |
stages/NN-name/
  CONTEXT.md             The stage's brief and contract.
  output/                What the stage made, ending with handoff.md.
CLAUDE.md, AGENTS.md, GEMINI.md   Pointers to IDENTITY.md, written by SLIDE.
```

## Working on a stage

1. Read `IDENTITY.md`, then `CONTEXT.md`, then the stage's `CONTEXT.md` and only the `_config/`
   files it names.
2. Read the previous stage's `output/`, starting with its `handoff.md`.
3. Write only in your stage's `output/`. Never edit another stage's folder or the files above.
4. Finish with `output/handoff.md`: what you made, decisions and why, open questions.

## Changing a workspace

- A stage is a folder under `stages/` whose name starts with a number; they run in name order.
  Every stage needs a `CONTEXT.md` and a row in `_config/models.md`.
- AI names in `models.md`: `claude`, `codex`, `gemini`, or `replay` (free pretend AI for
  testing). Any other value is used as a provider instance id from SLIDE's settings.
- Keep `CONTEXT.md`'s stage table in step with the stage folders.

## Running

The `slide-workspace` workflow runs a workspace: `slide/slide.sh run <folder>` from the SLIDE
checkout, or `t3 workflow start slide-workspace --input '{"workspace":"<full path>"}' --key <name>`.
Each stage ends at a review with Approve, Send back (with a note) or Stop.
