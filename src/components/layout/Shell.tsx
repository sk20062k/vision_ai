import {
  Activity, AlertOctagon, Car, Database, FileText, Film, LayoutDashboard, MessageSquare, Search,
  Settings as SettingsIcon,
} from "lucide-react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Banner } from "@/components/ui";
import { useHealth } from "@/hooks/queries";
import { useConnection } from "@/store/connection";
import { cn } from "@/utils/cn";

const WORKSPACE = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/knowledge", label: "Knowledge", icon: Database, strong: true },
  { to: "/videos", label: "Video Explorer", icon: Film, strong: true },
  { to: "/chat", label: "Knowledge Chat", icon: MessageSquare, strong: true },
  { to: "/search", label: "Video Search", icon: Search, strong: true },
  { to: "/events", label: "Investigations", icon: AlertOctagon },
  { to: "/accidents", label: "Accidents", icon: Car },
  { to: "/reports", label: "Reports", icon: FileText },
];
const SYSTEM = [
  { to: "/processing", label: "Processing Jobs", icon: Activity },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

function Nav({ items }: { items: typeof WORKSPACE | typeof SYSTEM }) {
  return (
    <ul className="space-y-0.5 max-lg:flex max-lg:gap-1 max-lg:space-y-0">
      {items.map((item) => (
        <li key={item.to}>
          <NavLink to={item.to} end={"end" in item ? item.end : false}
            className={({ isActive }) => cn("flex items-center gap-2 rounded-md px-2 py-1.5 whitespace-nowrap",
              isActive ? "bg-raised text-text" : "text-muted hover:bg-raised/60 hover:text-text",
              "strong" in item && item.strong && !isActive && "text-text/90")}>
            <item.icon className="size-4 shrink-0" aria-hidden />
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function Status() {
  const health = useHealth();
  const [color, text] = health.isError ? ["bg-danger", "Unreachable"]
    : !health.data ? ["bg-muted", "Checking…"]
    : health.data.status === "ok" ? ["bg-success", "Connected"] : ["bg-warning", "Degraded"];
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <span className={cn("size-2 rounded-full", color)} aria-hidden />{text}
    </p>
  );
}

function Problems() {
  const health = useHealth();
  if (health.isError) return <div className="mb-3"><Banner tone="danger">{(health.error as Error).message}</Banner></div>;
  return null;
}

export function Shell() {
  const url = useConnection((s) => s.baseUrl);
  const location = useLocation();
  if (!url) return <Navigate to="/connect" replace state={{ from: location.pathname + location.search }} />;
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="shrink-0 border-line bg-sidebar p-3 lg:sticky lg:top-0 lg:h-screen lg:w-52 lg:overflow-auto lg:border-r">
        <div className="mb-3 px-2">
          <p className="text-sm font-bold tracking-wider">VISION <span className="text-secondary">AI</span></p>
          <Status />
        </div>
        <nav aria-label="Main" className="max-lg:flex max-lg:gap-1 max-lg:overflow-x-auto max-lg:pb-1">
          <div>
            <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted max-lg:hidden">Workspace</p>
            <Nav items={WORKSPACE} />
          </div>
          <div className="lg:mt-4">
            <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted max-lg:hidden">System</p>
            <Nav items={SYSTEM} />
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 lg:p-5">
        <Problems />
        <Outlet />
      </main>
    </div>
  );
}
