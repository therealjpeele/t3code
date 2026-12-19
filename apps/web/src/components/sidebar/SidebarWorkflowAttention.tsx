import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { THREAD_STATUS_TEXT } from "@t3tools/client-runtime/state/thread-activity-announcement";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { plural, part, useGT, useMessages } from "gt-react";
import { BellIcon, WorkflowIcon } from "lucide-react";
import { Atom } from "effect/reactivity";
import { memo } from "react";

import { cn } from "../../lib/utils";
import { useEnvironmentQuery } from "../../state/query";
import { serverEnvironment } from "../../state/server";
import { environmentThreadShells } from "../../state/threads";
import { buildThreadRouteParams } from "../../threadRoutes";
import { useWorkflowEnvironmentIds } from "../workflows/useWorkflowEnvironmentIds";

interface WorkflowStepRow {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly title: string;
  readonly status: "approval" | "input" | "working";
}

const sameRow = (left: WorkflowStepRow, right: WorkflowStepRow | undefined) =>
  right !== undefined &&
  left.environmentId === right.environmentId &&
  left.threadId === right.threadId &&
  left.title === right.title &&
  left.status === right.status;

let heldRows: ReadonlyArray<WorkflowStepRow> = [];
// The agent steps of workflow runs that are under way, the ones waiting on a person first. Rows
// read only ids, titles and status, so streaming updates keep the held array.
const workflowStepRowsAtom = Atom.make((get) => {
  const waiting: Array<WorkflowStepRow> = [];
  const working: Array<WorkflowStepRow> = [];
  for (const thread of get(environmentThreadShells.quietThreadShellsAtom)) {
    if (thread.workflowRun === undefined || thread.archivedAt !== null) continue;
    const status = resolveThreadListStatus(thread);
    const row = { environmentId: thread.environmentId, threadId: thread.id, title: thread.title };
    if (status === "approval" || status === "input") waiting.push({ ...row, status });
    else if (status === "action") waiting.push({ ...row, status: "input" });
    else if (status === "working" || status === "preparing") {
      working.push({ ...row, status: "working" });
    }
  }
  const next = [...waiting, ...working];
  if (
    next.length !== heldRows.length ||
    next.some((row, index) => !sameRow(row, heldRows[index]))
  ) {
    heldRows = next;
  }
  return heldRows;
}).pipe(Atom.withLabel("sidebar-workflow-step-rows"));

const rowClassName =
  "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none";
const waitingClassName = "bg-warning/16 font-medium text-warning-foreground hover:bg-warning/24";

/**
 * Agent steps of workflow runs have no thread-list row, so their approvals and questions were
 * reachable only from inside the run. This keeps each of them, and the runs' own questions, in
 * sight above the thread list and a click away.
 */
export const SidebarWorkflowAttention = memo(function SidebarWorkflowAttention() {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const steps = useAtomValue(workflowStepRowsAtom);
  const environmentIds = useWorkflowEnvironmentIds();
  if (steps.length === 0 && environmentIds.length === 0) return null;
  return (
    <section aria-label={gt`Workflows`} className="mt-1 flex flex-col gap-px empty:hidden">
      {environmentIds.map((environmentId) => (
        <WorkflowQuestionsRow key={environmentId} environmentId={environmentId} />
      ))}
      {steps.map((step) => {
        const waits = step.status !== "working";
        return (
          <button
            key={`${step.environmentId}:${step.threadId}`}
            type="button"
            className={cn(
              rowClassName,
              waits
                ? waitingClassName
                : "text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground",
            )}
            onClick={() =>
              void navigate({
                to: "/$environmentId/$threadId",
                params: buildThreadRouteParams(scopeThreadRef(step.environmentId, step.threadId)),
              })
            }
          >
            {waits ? (
              <BellIcon aria-hidden className="mt-0.5 size-3.5 shrink-0 self-start" />
            ) : (
              <span
                aria-hidden
                className="mx-1 mt-1.5 size-1.5 shrink-0 self-start rounded-full bg-primary"
              />
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span>
                {m(
                  step.status === "approval"
                    ? THREAD_STATUS_TEXT.approval
                    : step.status === "input"
                      ? THREAD_STATUS_TEXT.input
                      : THREAD_STATUS_TEXT.working,
                )}
              </span>
              <span className="line-clamp-2 font-normal break-words">{step.title}</span>
            </span>
          </button>
        );
      })}
    </section>
  );
});

function WorkflowQuestionsRow({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const navigate = useNavigate();
  const count =
    useEnvironmentQuery(serverEnvironment.workflowsCounts({ environmentId, input: {} })).data
      ?.needsYou ?? 0;
  if (count === 0) return null;
  return (
    <button
      type="button"
      className={cn(rowClassName, waitingClassName)}
      onClick={() =>
        void navigate({ to: "/workflows", search: { env: environmentId, view: "queue" } })
      }
    >
      <WorkflowIcon aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {gt`${plural(
          { count },
          {
            one: part`${{ count }} workflow question waits for you`,
            other: part`${{ count }} workflow questions wait for you`,
          },
        )}`}
      </span>
    </button>
  );
}
