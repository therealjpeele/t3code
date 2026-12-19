// SLIDE workspace engine: runs any ICM workspace folder one stage at a time, on the AI each
// stage names in _config/models.md, and waits for a person's approval between stages.
// The folder is the only thing the AIs share: each stage reads the files earlier stages wrote.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const { workflow, step, agent, ask, stop, title } = T3;

// Friendly names people write in models.md. Anything else is used as a provider instance id.
const AIS: Record<string, { readonly instanceId: string; readonly model: string }> = {
  claude: { instanceId: "claudeAgent", model: "claude-sonnet-5-5" },
  codex: { instanceId: "codex", model: "gpt-6.3-astra" },
  gemini: { instanceId: "antigravity", model: "antigravity-default" },
  replay: { instanceId: "devReplay", model: "showcase" },
};

const MAX_ATTEMPTS = 5;

const POINTER = `# Read this first

This folder is a SLIDE workspace. Before you do anything here:

1. Read IDENTITY.md (what this workspace is).
2. Read CONTEXT.md (which stage does what).
3. Read the CONTEXT.md of the stage you are working on, and only the files it tells you to.

Write only in your stage's \`output/\` folder, and finish by writing \`output/handoff.md\`
for whoever comes next. This file is written by SLIDE; edit IDENTITY.md instead.
`;

const Stage = Schema.Struct({
  folder: Schema.String,
  ai: Schema.String,
  instanceId: Schema.String,
  model: Schema.String,
});

const Workspace = Schema.Struct({
  name: Schema.String,
  stages: Schema.Array(Stage),
});

const Output = Schema.Struct({
  files: Schema.Array(Schema.String),
  handoff: Schema.Boolean,
});

const read = (file: string) => (NodeFS.existsSync(file) ? NodeFS.readFileSync(file, "utf8") : "");

// Reads `| 01-plan | claude | optional-model |` rows; a stage may be named by its number alone.
const readModels = (text: string) => {
  const rows = new Map<string, { ai: string; model: string | undefined }>();
  for (const line of text.split("\n")) {
    const cells = line
      .split("|")
      .map((cell) => cell.trim())
      .filter((cell, index, all) => index > 0 && index < all.length - 1);
    if (cells.length < 2 || !/^\d/.test(cells[0] ?? "")) continue;
    const [stage = "", ai = "", model = ""] = cells;
    rows.set(stage.toLowerCase(), { ai: ai.toLowerCase(), model: model || undefined });
  }
  return rows;
};

const loadWorkspace = (root: string) =>
  Effect.try({
    try: () => {
      if (!NodePath.isAbsolute(root))
        throw new Error(`Give the workspace's full path, not ${root}.`);
      for (const required of ["IDENTITY.md", "CONTEXT.md", "stages"]) {
        if (!NodeFS.existsSync(NodePath.join(root, required))) {
          throw new Error(`${root} is not a workspace: it has no ${required}.`);
        }
      }
      const models = readModels(read(NodePath.join(root, "_config", "models.md")));
      const folders = NodeFS.readdirSync(NodePath.join(root, "stages"), { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && /^\d/.test(entry.name))
        .map((entry) => entry.name)
        .sort();
      if (folders.length === 0) throw new Error(`${root}/stages has no stage folders.`);
      const stages = folders.map((folder) => {
        if (!NodeFS.existsSync(NodePath.join(root, "stages", folder, "CONTEXT.md"))) {
          throw new Error(`Stage ${folder} has no CONTEXT.md.`);
        }
        const row = models.get(folder.toLowerCase()) ?? models.get(folder.split("-")[0] ?? "");
        if (row === undefined) {
          throw new Error(`_config/models.md does not say which AI runs stage ${folder}.`);
        }
        const known = AIS[row.ai];
        return {
          folder,
          ai: row.ai,
          instanceId: known?.instanceId ?? row.ai,
          model: row.model ?? known?.model ?? "default",
        };
      });

      for (const pointer of ["CLAUDE.md", "AGENTS.md", "GEMINI.md"]) {
        const file = NodePath.join(root, pointer);
        if (!NodeFS.existsSync(file)) NodeFS.writeFileSync(file, POINTER);
      }
      // T3 Code's undo points need a git folder.
      if (!NodeFS.existsSync(NodePath.join(root, ".git"))) {
        const git = (...args: Array<string>) =>
          NodeChildProcess.execFileSync(
            "git",
            ["-c", "user.name=SLIDE", "-c", "user.email=slide@localhost", ...args],
            { cwd: root, stdio: "ignore" },
          );
        git("init", "--quiet");
        git("add", "--all");
        git("commit", "--quiet", "--allow-empty", "-m", "Start SLIDE workspace");
      }

      const heading = read(NodePath.join(root, "IDENTITY.md")).match(/^#\s+(.+)$/m)?.[1];
      return { name: heading?.trim() || NodePath.basename(root), stages };
    },
    catch: (cause) => (cause instanceof Error ? cause.message : String(cause)),
  });

const listOutput = (root: string, folder: string) =>
  Effect.sync(() => {
    const output = NodePath.join(root, "stages", folder, "output");
    const files = NodeFS.existsSync(output)
      ? NodeFS.readdirSync(output, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile() && entry.name !== ".gitkeep")
          .map((entry) =>
            NodePath.relative(root, NodePath.join(entry.parentPath, entry.name)).replaceAll(
              "\\",
              "/",
            ),
          )
          .sort()
      : [];
    return { files, handoff: NodeFS.existsSync(NodePath.join(output, "handoff.md")) };
  });

const briefFor = (
  root: string,
  folder: string,
  previous: string | undefined,
  sentBack: string | undefined,
) =>
  [
    `You are running stage ${folder} of the SLIDE workspace at ${root}.`,
    "",
    "This workspace is a folder that explains itself. Other AIs work on other stages and you",
    "cannot talk to them: everything you need is in files, and everything you hand on must be too.",
    "",
    "1. Read IDENTITY.md, then CONTEXT.md.",
    `2. Read stages/${folder}/CONTEXT.md. It is your brief and contract. Read the _config/ files it names.`,
    previous === undefined
      ? "3. This is the first stage."
      : `3. Read the approved work of the stage before you: stages/${previous}/output/, starting with its handoff.md.`,
    `4. Do the stage's work. Write files only in stages/${folder}/output/; never change other stages' folders or the files above.`,
    `5. Last, write stages/${folder}/output/handoff.md: what you made, decisions you took and why, and open questions for the next stage.`,
    "6. End with a short summary for the person who will review this stage.",
    ...(sentBack === undefined
      ? []
      : [
          "",
          "The reviewer sent your earlier attempt back with this note. Your earlier files are still in",
          `stages/${folder}/output/: change them to address it, and update handoff.md.`,
          "",
          sentBack,
        ]),
  ].join("\n");

const Payload = Schema.Struct({ workspace: Schema.String });

export default workflow(
  "slide-workspace",
  { version: 1, payload: Payload, asks: { gate: "Stage review" } },
  Effect.fn(function* (payload) {
    const root = payload.workspace.replace(/[/\\]+$/, "");
    const loaded = yield* step.try("read-workspace", { returns: Workspace }, loadWorkspace(root));
    if (loaded.outcome === "failed") return yield* stop(loaded.reason);
    const workspace = loaded.value;
    yield* title(`Workspace: ${workspace.name}`);

    let previous: string | undefined;
    for (const stage of workspace.stages) {
      let sentBack: string | undefined;
      for (let attempt = 1; ; attempt++) {
        const name = `${stage.folder}/${attempt}`;
        const ran = yield* agent.try(`${name}/run`, {
          project: root,
          title: `${workspace.name}: ${stage.folder} (${stage.ai})`,
          model: { instanceId: stage.instanceId, model: stage.model },
          // A stage only needs to write files, and some Claude setups refuse full access.
          runtimeMode: "auto-accept-edits",
          brief: briefFor(root, stage.folder, previous, sentBack),
        });
        const output = yield* step(
          `${name}/output`,
          { returns: Output },
          listOutput(root, stage.folder),
        );

        const lastAttempt = attempt >= MAX_ATTEMPTS;
        const stopChoice = {
          value: "Stop",
          description: "End the run here. The files stay as they are.",
        };
        const answer =
          ran.outcome === "failed"
            ? yield* ask(`${name}/gate`, {
                kind: "gate",
                title: `${stage.folder} (${stage.ai}) did not finish: ${ran.reason}`,
                choices: [
                  ...(lastAttempt
                    ? []
                    : [
                        {
                          value: "Try again",
                          description: "Run this stage again once the problem is fixed.",
                        },
                      ]),
                  stopChoice,
                ],
                data: {
                  stage: stage.folder,
                  ai: `${stage.ai} (${stage.model})`,
                  files: output.files,
                },
              })
            : yield* ask(`${name}/gate`, {
                kind: "gate",
                title:
                  `Review ${stage.folder} (${stage.ai}): ${output.files.length} file(s)` +
                  (output.handoff ? "" : ", no handoff.md"),
                choices: [
                  {
                    value: "Approve",
                    description:
                      "Hand this stage's output to the next stage. Edit its files first if you want to.",
                  },
                  ...(lastAttempt
                    ? []
                    : [
                        {
                          value: "Send back",
                          description: "Run this stage again with your note.",
                          requireReason: true,
                        },
                      ]),
                  stopChoice,
                ],
                data: {
                  stage: stage.folder,
                  ai: `${stage.ai} (${stage.model})`,
                  summary: String(ran.value),
                  files: output.files,
                  thread: ran.thread,
                },
              });
        if (Option.isNone(answer) || answer.value.choice === "Stop") {
          return yield* stop(`stopped at ${stage.folder}`);
        }
        if (answer.value.choice === "Approve") break;
        if (answer.value.choice === "Send back") sentBack = answer.value.reason;
      }
      previous = stage.folder;
    }
    return { workspace: workspace.name, stages: workspace.stages.map((stage) => stage.folder) };
  }),
);
