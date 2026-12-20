import { createBrowserRouter, Link } from "react-router";
import { Shell } from "./components/layout/Shell";
import { Empty } from "./components/ui";
import { AccidentDetail } from "./pages/AccidentDetail";
import { Accidents } from "./pages/Accidents";
import { AIChat } from "./pages/AIChat";
import { Connect } from "./pages/Connect";
import { Investigations } from "./pages/Investigations";
import { Knowledge } from "./pages/Knowledge";
import { KnowledgeDetail } from "./pages/KnowledgeDetail";
import { Overview } from "./pages/Overview";
import { ProcessingJobs } from "./pages/ProcessingJobs";
import { Reports } from "./pages/Reports";
import { Settings } from "./pages/Settings";
import { VideoExplorer } from "./pages/VideoExplorer";
import { VideoSearch } from "./pages/VideoSearch";

const NotFound = () => (
  <Empty title="Page not found"><Link className="text-primary" to="/">Go to Overview</Link></Empty>
);

export const router = createBrowserRouter([
  { path: "/connect", element: <Connect /> },
  {
    element: <Shell />,
    children: [
      { path: "/", element: <Overview /> },
      { path: "/knowledge", element: <Knowledge /> },
      { path: "/knowledge/:knowledgeId", element: <KnowledgeDetail /> },
      { path: "/videos/:videoId?", element: <VideoExplorer /> },
      { path: "/chat/:chatId?", element: <AIChat /> },
      { path: "/search", element: <VideoSearch /> },
      { path: "/events/:eventId?", element: <Investigations /> },
      { path: "/accidents", element: <Accidents /> },
      { path: "/accidents/:accidentId", element: <AccidentDetail /> },
      { path: "/reports", element: <Reports /> },
      { path: "/processing", element: <ProcessingJobs /> },
      { path: "/settings", element: <Settings /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
