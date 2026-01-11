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
        <div className="row" style={{ marginBottom: 0 }}>
          <h2 style={{ margin: 0, flex: 1 }}>{title}</h2>
          <button
            onClick={() => setExpanded(!expanded)}
            style={{
              padding: "4px 8px",
              fontSize: "12px",
              background: "transparent",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              borderRadius: "4px",
              color: "inherit",
              cursor: "pointer",
            }}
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
