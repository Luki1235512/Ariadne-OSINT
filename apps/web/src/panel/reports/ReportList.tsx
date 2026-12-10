import type { EventSummary } from "@ariadne/shared";
import { formatDateTime } from "../format";
import "../panel.css";
import { useId, type ReactNode } from "react";

interface ReportListProps {
  title: string;
  shown: readonly EventSummary[];
  total: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose?: () => void;
  controls?: ReactNode;
  emptyText?: string;
  note?: ReactNode;
}

export function ReportList({
  title,
  shown,
  total,
  selectedId,
  onSelect,
  onClose,
  controls,
  emptyText = "No reports. Move or zoom the map.",
  note,
}: ReportListProps) {
  const titleId = useId();
  return (
    <section className="reports" aria-labelledby={titleId}>
      <div className="reports-header">
        <h2 id={titleId}>
          {title} <span className="in-view-count">({total})</span>
        </h2>
        {onClose !== undefined && (
          <button type="button" className="reports-close" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      {controls}
      {total === 0 ? (
        <p className="panel-hint">{emptyText}</p>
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
                {report.publisher ?? "Unknown outlet"} · {formatDateTime(report.startsAt)}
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
      {note}
    </section>
  );
}
