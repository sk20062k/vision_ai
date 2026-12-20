import { useLocation, useNavigate } from "react-router";
import { ConnectForm } from "@/components/layout/ConnectForm";
import { Banner, Card } from "@/components/ui";
import { useConnection } from "@/store/connection";

export function Connect() {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const notice = useConnection((s) => s.notice);
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <Card className="w-full max-w-sm p-5">
        <p className="text-xl font-bold tracking-wider">VISION <span className="text-secondary">AI</span></p>
        <p className="mb-4 mt-1 text-muted">Connect to your self-hosted video intelligence infrastructure.</p>
        {notice && <div className="mb-3"><Banner>{notice}</Banner></div>}
        <ConnectForm onConnected={() => navigate(from, { replace: true })} />
        <p className="mt-4 text-xs text-muted">
          Group videos into Knowledge, understand what happened, and chat with your footage.
        </p>
      </Card>
    </div>
  );
}
