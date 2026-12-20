import {
  Activity, AlertOctagon, Car, ChevronsLeft, ChevronsRight, Database, FileText, Film, LayoutDashboard,
  MessageSquare, Search, Settings as SettingsIcon, TriangleAlert,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Banner } from "@/components/ui";
import { useHealth } from "@/hooks/queries";
import { useConnection } from "@/store/connection";
import { cn } from "@/utils/cn";

type Item = { to: string; label: string; icon: ComponentType<{ className?: string }>; end?: boolean };
const PRIMARY: Item[] = [
  { to: "/knowledge", label: "Knowledge", icon: Database },
  { to: "/videos", label: "Video Explorer", icon: Film },
  { to: "/chat", label: "Knowledge Chat", icon: MessageSquare },
  { to: "/search", label: "Video Search", icon: Search },
];
const REVIEW: Item[] = [
  { to: "/events", label: "Investigations", icon: AlertOctagon },
  { to: "/accidents", label: "Accidents", icon: Car },
  { to: "/reports", label: "Reports", icon: FileText },
];
const SYSTEM: Item[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/processing", label: "Processing Jobs", icon: Activity },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

function NavItem({ item, active, collapsed, onNavigate }: {
  item: Item; active: boolean; collapsed: boolean; onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={({ }) => cn(
        "group relative flex cursor-pointer items-center gap-2.5 rounded-md whitespace-nowrap text-sm transition-colors duration-150",
        collapsed ? "justify-center px-2 py-2" : "px-2.5 py-1.5",
        active ? "bg-primary/15 font-medium text-text" : "text-muted hover:bg-raised hover:text-text",
      )}
    >
      {active && <span aria-hidden className="absolute left-0 h-4 w-0.5 -translate-x-px rounded-full bg-primary" />}
      <Icon className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted group-hover:text-text")} />
      {!collapsed && item.label}
    </NavLink>
  );
}

function NavGroup({ label, items, currentPath, collapsed, onNavigate }: {
  label: string; items: Item[]; currentPath: string; collapsed: boolean; onNavigate?: () => void;
}) {
  return (
    <div className="lg:mt-4 max-lg:mt-2">
      {!collapsed && <p className="mb-1 px-2.5 text-xs font-semibold uppercase tracking-widest text-muted/80 max-lg:hidden">{label}</p>}
      <ul className="space-y-0.5 max-lg:flex max-lg:gap-1 max-lg:space-y-0">
        {items.map((item) => (
          <li key={item.to}>
            <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate}
              active={item.end ? currentPath === item.to : currentPath.startsWith(item.to)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Which services are down and what that stops, for the sidebar health popover. */
function useHealthDetail() {
  const health = useHealth();
  if (health.isError) return { ok: false as const, text: "Unreachable", problems: [] as string[] };
  if (!health.data) return null;
  const down = (["mongo", "qdrant", "embedder"] as const).filter((k) => health.data![k] !== "ok");
  const missing = { text_embeddings: "Text embeddings are not configured: videos cannot become ready for chat.",
    rerank: "Reranking is not configured: answers use search order.",
    answer_model: "The answer model is not configured: chat is unavailable." } as const;
  const problems = [
    ...down.map((k) => `${{ mongo: "Database", qdrant: "Search index", embedder: "Video model" }[k]} is unreachable`),
    ...(Object.keys(missing) as (keyof typeof missing)[]).filter((k) => health.data![k] !== "set").map((k) => missing[k]),
  ];
  return { ok: health.data.status === "ok" && !problems.length, text: health.data.status === "ok" ? "Connected" : "Degraded", problems, detail: health.data };
}

function Status({ collapsed }: { collapsed: boolean }) {
  const health = useHealthDetail();
  const [open, setOpen] = useState(false);
  if (!health) return <p className="flex items-center gap-1.5 px-2.5 text-xs text-muted"><span className="size-2 rounded-full bg-muted" aria-hidden />Checking…</p>;
  const color = health.ok ? "bg-success" : health.text === "Degraded" ? "bg-warning" : "bg-danger";
  const dot = <span className={cn("size-2 shrink-0 rounded-full", color)} aria-hidden />;
  if (health.ok) {
    return <p className="flex items-center gap-1.5 text-xs text-muted">{dot}{!collapsed && "All services up"}</p>;
  }
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-left text-xs text-warning hover:bg-raised max-lg:justify-center">
        {dot}{!collapsed && <><span>{health.text}</span><TriangleAlert className="ml-auto size-3" aria-hidden /></>}
      </button>
      {open && (
        <div role="dialog" aria-label="Server health"
          className="absolute bottom-full left-0 z-30 mb-1 w-64 rounded-lg border border-line bg-raised p-3 text-xs shadow-xl max-lg:fixed max-lg:bottom-auto max-lg:top-14 max-lg:left-3">
          <p className="mb-1.5 font-medium text-warning">{health.text === "Degraded" ? "Some things are unavailable:" : "The server cannot be reached."}</p>
          {health.problems.length
            ? <ul className="list-disc space-y-1 pl-4 text-muted">{health.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            : <p className="text-muted">Everything else keeps working. See Settings for details.</p>}
        </div>
      )}
    </div>
  );
}

function Problems() {
  const health = useHealth();
  if (health.isError) return <div className="mb-3"><Banner tone="danger" summary="The server cannot be reached.">{(health.error as Error).message}</Banner></div>;
  return null;
}

export function Shell() {
  const url = useConnection((s) => s.baseUrl);
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  if (!url) return <Navigate to="/connect" replace state={{ from: location.pathname + location.search }} />;

  const nav = (
    <nav aria-label="Main" className="max-lg:flex max-lg:gap-2 max-lg:overflow-x-auto max-lg:pb-1">
      <NavGroup label="Workspace" items={PRIMARY} currentPath={location.pathname} collapsed={collapsed} />
      <NavGroup label="Review" items={REVIEW} currentPath={location.pathname} collapsed={collapsed} />
      <NavGroup label="System" items={SYSTEM} currentPath={location.pathname} collapsed={collapsed} />
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Narrow screens: one horizontal nav row (a test checks it stays short). */}
      <div className="border-b border-line bg-sidebar px-3 py-2 lg:hidden">
        {nav}
      </div>
      <aside className={cn("shrink-0 border-line bg-sidebar p-3 transition-[width] duration-150 max-lg:hidden",
        "lg:sticky lg:top-0 lg:h-screen lg:overflow-auto lg:border-r",
        collapsed ? "lg:w-14" : "lg:w-52")}>
        <div className={cn("mb-3 flex items-center", collapsed ? "justify-center px-0" : "gap-2 px-2.5")}>
          {!collapsed && <p className="flex-1 truncate text-sm font-bold tracking-wider">VISION <span className="text-secondary">AI</span></p>}
          {collapsed && <span aria-hidden className="text-sm font-bold text-secondary">V</span>}
          <button type="button" onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden cursor-pointer rounded p-1 text-muted hover:bg-raised hover:text-text lg:block">
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          </button>
        </div>
        <Status collapsed={collapsed} />
        <div className="lg:mt-3">{nav}</div>
      </aside>
      <main className="min-w-0 flex-1 p-4 lg:p-6">
        <Problems />
        <Outlet />
      </main>
    </div>
  );
}
