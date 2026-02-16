import type { ReactNode } from "react";
import { useState } from "react";

interface PanelProps {
  title: string;
  children: ReactNode;
  defaultExpanded?: boolean;
}

export function Panel({ title, children, defaultExpanded = true }: PanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="row panel-header__row">
          <h2 className="panel-header__title">{title}</h2>
          <button
            onClick={() => setExpanded(!expanded)}
            className="panel-header__toggle"
          >
            {expanded ? "▼" : "▶"}
          </button>
        </div>
      </div>
      {expanded && (
        <>
          <div className="panel-content">{children}</div>
          <div className="panel-bottomCap" aria-hidden="true" />
        </>
      )}
    </section>
  );
}
