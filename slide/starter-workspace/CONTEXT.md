# Stages

<!-- Layer 1. One line per stage, in order. Stage folders run in name order. -->

| Stage   | Does                                    | Reads                                    | Writes                          |
| ------- | --------------------------------------- | ---------------------------------------- | ------------------------------- |
| 01-plan | Turns the idea into a short, clear plan | its CONTEXT.md, `_config/conventions.md` | `stages/01-plan/output/plan.md` |
| 02-make | Makes what the plan describes           | `stages/01-plan/output/`                 | `stages/02-make/output/`        |

Every stage ends by writing `output/handoff.md`. A person approves each stage before the next starts.
