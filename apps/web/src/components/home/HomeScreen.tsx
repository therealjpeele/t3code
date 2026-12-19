import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import { plural, part, T, useGT, Var } from "gt-react";
import { ArrowUpIcon, MessageSquareIcon, PanelLeftCloseIcon } from "lucide-react";
import * as Schema from "effect/Schema";
import { useState, type CSSProperties } from "react";

import { isElectron } from "../../env";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { cn, isMacPlatform } from "../../lib/utils";
import { useProjects, useVisibleThreadShells } from "../../state/entities";
import { sortScopedProjectsForSidebar } from "../Sidebar.logic";

const CHAT_OPEN_STORAGE_KEY = "slide:home-chat-open";
// The macOS window buttons sit over the top-left corner of a desktop window.
const WINDOW_BUTTONS_INSET: CSSProperties = {
  paddingLeft: "var(--desktop-window-controls-inset, 90px)",
};
const THUMBNAIL_SHAPES = ["4 / 5", "1 / 1", "3 / 4", "4 / 3", "2 / 3"] as const;

/** A stable number per project, so a placeholder keeps its colour and shape between visits. */
function projectSeed(project: EnvironmentProject) {
  let seed = 0;
  for (const char of `${project.environmentId}:${project.id}`) {
    seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  }
  return seed;
}

export function HomeScreen() {
  const projects = useProjects();
  const threads = useVisibleThreadShells();
  const handleNewThread = useNewThreadHandler();
  const reserveWindowButtons = isElectron && isMacPlatform(navigator.platform);
  const [chatOpen, setChatOpen] = useLocalStorage(CHAT_OPEN_STORAGE_KEY, true, Schema.Boolean);

  const galleryProjects = sortScopedProjectsForSidebar(
    projects.filter((project) => project.archivedAt == null && project.isScratch !== true),
    threads,
    "updated_at",
  );
  const chatProject = galleryProjects[0] ?? null;
  const conversationCounts = new Map<string, number>();
  for (const thread of threads) {
    const key = `${thread.environmentId}:${thread.projectId}`;
    conversationCounts.set(key, (conversationCounts.get(key) ?? 0) + 1);
  }

  const openProject = (project: EnvironmentProject, prompt?: string) =>
    handleNewThread(
      scopeProjectRef(project.environmentId, project.id),
      prompt === undefined ? undefined : { prompt },
    );

  return (
    <div className="flex h-dvh min-h-0 w-full flex-1 overflow-hidden bg-black text-white">
      {chatOpen ? (
        <ChatPanel
          reserveWindowButtons={reserveWindowButtons}
          projectTitle={chatProject?.title ?? null}
          onCollapse={() => setChatOpen(false)}
          onSend={(prompt) => {
            if (chatProject !== null) void openProject(chatProject, prompt);
          }}
        />
      ) : (
        <CollapsedChatRail onExpand={() => setChatOpen(true)} />
      )}
      <ProjectGallery
        reserveWindowButtons={reserveWindowButtons && !chatOpen}
        projects={galleryProjects}
        conversationCount={(project) =>
          conversationCounts.get(`${project.environmentId}:${project.id}`) ?? 0
        }
        onOpen={(project) => void openProject(project)}
      />
    </div>
  );
}

function ChatPanel({
  reserveWindowButtons,
  projectTitle,
  onCollapse,
  onSend,
}: {
  readonly reserveWindowButtons: boolean;
  readonly projectTitle: string | null;
  readonly onCollapse: () => void;
  readonly onSend: (prompt: string) => void;
}) {
  const gt = useGT();
  const [draft, setDraft] = useState("");
  const canSend = projectTitle !== null && draft.trim().length > 0;
  const send = () => {
    if (!canSend) return;
    onSend(draft.trim());
    setDraft("");
  };

  return (
    <aside
      aria-label={gt`Chat`}
      className="flex w-[22rem] shrink-0 flex-col border-r border-white/10 bg-black"
    >
      <header
        className={cn(
          "flex h-(--workspace-topbar-height) shrink-0 items-center justify-between gap-2 px-4",
          isElectron && "drag-region",
        )}
        style={reserveWindowButtons ? WINDOW_BUTTONS_INSET : undefined}
      >
        <span className="text-sm font-medium text-white/80">
          <T>Chat</T>
        </span>
        <button
          type="button"
          onClick={onCollapse}
          aria-label={gt`Hide chat`}
          className="rounded-md p-1.5 text-white/50 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-inset focus-visible:outline-none"
        >
          <PanelLeftCloseIcon aria-hidden className="size-4" />
        </button>
      </header>
      <div className="flex flex-1 items-end px-4 pb-4">
        <p className="text-xs leading-relaxed text-white/40">
          {projectTitle === null ? (
            <T>Add a project to start chatting.</T>
          ) : (
            <T>
              Your message opens as a new conversation in{" "}
              <strong>
                <Var>{projectTitle}</Var>
              </strong>
              , ready to send.
            </T>
          )}
        </p>
      </div>
      <form
        className="m-3 mt-0 flex items-end gap-2 rounded-xl border border-white/15 bg-white/[0.04] p-2 focus-within:border-white/35"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
          rows={2}
          disabled={projectTitle === null}
          aria-label={gt`Message`}
          placeholder={gt`Message…`}
          className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-1.5 py-1 text-sm text-white outline-none placeholder:text-white/35"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label={gt`Send`}
          className="rounded-lg bg-white p-1.5 text-black disabled:bg-white/15 disabled:text-white/40 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-inset focus-visible:outline-none"
        >
          <ArrowUpIcon aria-hidden className="size-4" />
        </button>
      </form>
    </aside>
  );
}

function CollapsedChatRail({ onExpand }: { readonly onExpand: () => void }) {
  const gt = useGT();
  return (
    <div
      className={cn(
        "flex w-12 shrink-0 flex-col items-center border-r border-white/10 pt-(--workspace-topbar-height)",
        isElectron && "drag-region",
      )}
    >
      <button
        type="button"
        onClick={onExpand}
        aria-label={gt`Show chat`}
        className="rounded-md p-2 text-white/50 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-inset focus-visible:outline-none"
      >
        <MessageSquareIcon aria-hidden className="size-4" />
      </button>
    </div>
  );
}

function ProjectGallery({
  reserveWindowButtons,
  projects,
  conversationCount,
  onOpen,
}: {
  readonly reserveWindowButtons: boolean;
  readonly projects: ReadonlyArray<EnvironmentProject>;
  readonly conversationCount: (project: EnvironmentProject) => number;
  readonly onOpen: (project: EnvironmentProject) => void;
}) {
  const gt = useGT();
  return (
    <main aria-label={gt`Projects`} className="min-w-0 flex-1 overflow-y-auto">
      <header
        className={cn(
          "sticky top-0 z-10 flex h-(--workspace-topbar-height) items-center bg-black/90 px-6 backdrop-blur",
          isElectron && "drag-region",
        )}
        style={reserveWindowButtons ? WINDOW_BUTTONS_INSET : undefined}
      >
        <h1 className="text-sm font-medium text-white/80">
          <T>Projects</T>
        </h1>
      </header>
      {projects.length === 0 ? (
        <p className="px-6 pt-10 text-sm text-white/40">
          <T>No projects yet.</T>
        </p>
      ) : (
        <ul className="columns-[14rem] gap-4 px-6 pt-2 pb-10">
          {projects.map((project) => (
            <li key={`${project.environmentId}:${project.id}`} className="mb-4 break-inside-avoid">
              <ProjectCard
                project={project}
                conversations={conversationCount(project)}
                onOpen={() => onOpen(project)}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function ProjectCard({
  project,
  conversations,
  onOpen,
}: {
  readonly project: EnvironmentProject;
  readonly conversations: number;
  readonly onOpen: () => void;
}) {
  const gt = useGT();
  const count = conversations;
  const seed = projectSeed(project);
  const hue = seed % 360;
  const thumbnailStyle: CSSProperties = {
    aspectRatio: THUMBNAIL_SHAPES[seed % THUMBNAIL_SHAPES.length],
    backgroundImage: `linear-gradient(${(seed >> 3) % 360}deg, hsl(${hue} 45% 22%), hsl(${(hue + 50) % 360} 55% 9%))`,
  };
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group block w-full text-left focus-visible:outline-none"
    >
      <div
        className="flex items-center justify-center overflow-hidden rounded-2xl ring-1 ring-white/10 transition-[box-shadow,filter] group-hover:ring-white/30 group-hover:brightness-125 group-focus-visible:ring-2 group-focus-visible:ring-white group-focus-visible:ring-inset"
        style={thumbnailStyle}
      >
        <span aria-hidden className="text-5xl font-semibold text-white/25 select-none">
          {project.title.slice(0, 1).toUpperCase()}
        </span>
      </div>
      <div className="px-1 pt-2">
        <div className="truncate text-sm font-medium text-white/90">{project.title}</div>
        <div className="text-xs text-white/40">
          {gt`${plural(
            { count },
            {
              one: part`${{ count }} conversation`,
              other: part`${{ count }} conversations`,
            },
          )}`}
        </div>
      </div>
    </button>
  );
}
