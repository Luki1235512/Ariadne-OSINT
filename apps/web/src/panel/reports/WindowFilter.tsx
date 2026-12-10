import { EVENT_WINDOWS, type EventWindow } from "@ariadne/shared";
import "../panel.css";

const LABELS: Readonly<Record<EventWindow, string>> = {
  "24h": "24 hours",
  "7d": "7 days",
  "30d": "30 days",
};

interface WindowFilterProps {
  value: EventWindow;
  onChange: (next: EventWindow) => void;
}

export function WindowFilter({ value, onChange }: WindowFilterProps) {
  return (
    <fieldset className="window-filter">
      <legend>Reports from the last</legend>
      <div className="window-options">
        {EVENT_WINDOWS.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name="event-window"
              value={option}
              checked={option === value}
              onChange={() => {
                onChange(option);
              }}
            />
            <span>{LABELS[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
