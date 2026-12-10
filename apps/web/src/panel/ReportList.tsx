import type { EventSummary } from "@ariadne/shared";
import { formatReportTime } from "./reports";
import "./panel.css";

interface ReportListProps {
  title: string;
  shown: readonly EventSummary[];
  total: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose?: () => void;
}

export function ReportList({
  title,
  shown,
  total,
  selectedId,
  onSelect,
  onClose,
}: ReportListProps) {
  return (
    <section className="reports" aria-labelledby="reports-title">
      <div className="reports-header">
        <h2 id="reports-title">
          {title} <span className="in-view-count">({total})</span>
        </h2>
        {onClose !== undefined && (
          <button type="button" className="reports-close" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      {total === 0 ? (
        <p className="panel-hint">No reports. Move or zoom the map.</p>
      ) : (
        <ul className="reports-list">
          {shown.map((report) => (
            <li key={report.id}>
              <button
                type="button"
                className="link-target"
                aria-current={report.id === selectedId ? "true" : undefined}
                onClick={() => {
                  onSelect(report.id);
                }}
              >
                {report.displayName}
              </button>
              <span className="source-meta">
                {report.publisher ?? "Unknown outlet"} · {formatReportTime(report.startsAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {total > shown.length && (
        <p className="panel-hint">
          Showing the newest {shown.length} of {total}. Zoom in to see the rest.
        </p>
      )}
    </section>
  );
}
