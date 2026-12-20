import { Copy, LogOut, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router";
import { ConnectForm } from "@/components/layout/ConnectForm";
import { HealthList } from "@/components/layout/HealthList";
import { Button, Card, ErrorState, Loading, PageHeader } from "@/components/ui";
import { queryClient } from "@/hooks/queryClient";
import { useHealth } from "@/hooks/queries";
import { useConnection } from "@/store/connection";

export function Settings() {
  const navigate = useNavigate();
  const { baseUrl, disconnect } = useConnection();
  const health = useHealth();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3">Server</h2>
          <ConnectForm key={baseUrl} initial={baseUrl ?? ""} submitLabel="Save and connect" onConnected={() => {}} />
          <Button className="mt-3" variant="ghost" onClick={() => { disconnect(); queryClient.clear(); navigate("/connect"); }}>
            <LogOut className="size-3.5" aria-hidden />Disconnect
          </Button>
        </Card>
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2>Health</h2>
            <Button size="sm" onClick={() => health.refetch()} busy={health.isFetching}>
              <RefreshCw className="size-3" aria-hidden />Refresh
            </Button>
          </div>
          {health.isLoading ? <Loading /> : health.isError ? <ErrorState error={health.error} />
            : health.data && <HealthList health={health.data} />}
          <div className="mt-4 border-t border-line pt-3 text-xs text-muted">
            <p>This page's address, for <code>CORS_ORIGINS</code> on the server:</p>
            <p className="mt-1 flex items-center gap-2">
              <code className="rounded bg-raised px-1.5 py-0.5 text-text">{location.origin}</code>
              <Button size="sm" variant="ghost" aria-label="Copy address" onClick={() => navigator.clipboard.writeText(location.origin)}>
                <Copy className="size-3" />
              </Button>
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
