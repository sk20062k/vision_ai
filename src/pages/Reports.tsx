import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { accidents as api } from "@/api/endpoints";
import { mediaUrl } from "@/api/client";
import { Banner, Button, Card, Empty, ErrorState, Loading, PageHeader, Pager } from "@/components/ui";
import { ReviewBadge } from "@/components/video/media";
import { dateTime } from "@/utils/format";
import { ACCIDENT_WARNING } from "./Accidents";

const PAGE = 25;

export function Reports() {
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const list = useQuery({ queryKey: ["accidents", "reports", offset], queryFn: () => api.list({ limit: PAGE, offset }) });
  // Links expire, so a fresh one is fetched when the report is opened.
  const open = async (id: string) => {
    const tab = window.open("", "_blank");
    try {
      const accident = await api.get(id);
      if (tab) { tab.opener = null; tab.location.href = mediaUrl(accident.report_url); }
    } catch (problem) { tab?.close(); setError(problem as Error); }
  };
  const download = async (id: string) => {
    try {
      const report = await api.report(id);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
      link.download = `accident-${id}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (problem) { setError(problem as Error); }
  };
  return (
    <>
      <PageHeader title="Reports" description="Accident reports. Print one to save it as a PDF from your browser." />
      <div className="mb-3"><Banner>{ACCIDENT_WARNING}</Banner></div>
      {error && <div className="mb-3"><ErrorState error={error} /></div>}
      {list.isLoading ? <Loading /> : list.isError ? <ErrorState error={list.error} retry={list.refetch} />
        : !list.data!.accidents.length ? <Empty title="No reports yet">A report exists for each possible accident that is found.</Empty> : (
          <>
            <Card className="overflow-x-auto">
              <table>
                <thead><tr><th>Report</th><th>Video</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>{list.data!.accidents.map((a) => (
                  <tr key={a.accident_id}>
                    <td><Link className="font-medium hover:underline" to={`/accidents/${a.accident_id}`}>{a.title}</Link></td>
                    <td><Link className="hover:underline" to={`/videos/${a.video_id}?t=${a.impact_time}`}>{a.filename}</Link></td>
                    <td className="whitespace-nowrap">{dateTime(a.at ?? a.created_at)}</td>
                    <td><ReviewBadge status={a.status} /></td>
                    <td><div className="flex flex-wrap gap-1">
                      <Button size="sm" onClick={() => void open(a.accident_id)}><Printer className="size-3" aria-hidden />View / print</Button>
                      <Button size="sm" variant="ghost" onClick={() => void download(a.accident_id)}><Download className="size-3" aria-hidden />JSON</Button>
                    </div></td>
                  </tr>))}</tbody>
              </table>
            </Card>
            <Pager offset={offset} limit={PAGE} total={list.data!.total} onChange={setOffset} />
          </>)}
    </>
  );
}
