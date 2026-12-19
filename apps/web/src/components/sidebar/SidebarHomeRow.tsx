import { useNavigate } from "@tanstack/react-router";
import { T } from "gt-react";
import { LayoutGridIcon } from "lucide-react";

/** The way back to SLIDE's home screen, which shows every project as a card. */
export function SidebarHomeRow() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className="mt-1 flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"
      onClick={() => void navigate({ to: "/home" })}
    >
      <LayoutGridIcon aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        <T>Home</T>
      </span>
    </button>
  );
}
