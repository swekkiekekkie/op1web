import type { ReactNode } from "react";
import { useState } from "react";

interface SidebarProps {
  children: ReactNode;
  defaultOpen?: boolean;
  width?: number;
}

export function Sidebar({ children, defaultOpen = false, width = 320 }: SidebarProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <aside
      className={`io-sidebar${open ? " io-sidebar--open" : ""}`}
      style={{ ["--sidebar-width" as any]: `${width}px` }}
    >
      <div className="io-sidebar__panel" aria-hidden={!open}>
        <button
          className="io-sidebar__toggle"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close sidebar" : "Open sidebar"}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="5" x2="17" y2="5" />
            <line x1="3" y1="10" x2="17" y2="10" />
            <line x1="3" y1="15" x2="17" y2="15" />
          </svg>
        </button>
        <div className="io-sidebar__content">{children}</div>
      </div>
    </aside>
  );
}
