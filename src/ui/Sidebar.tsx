import type { ReactNode } from "react";
import { useState } from "react";

interface SidebarProps {
  children: ReactNode;
  defaultOpen?: boolean;
  width?: number;
  label?: string;
}

export function Sidebar({ children, defaultOpen = false, width = 320, label = "I/O" }: SidebarProps) {
  const [open, setOpen] = useState(defaultOpen);
  const toggleOffset = open ? width : 0;

  return (
    <aside
      className={`io-sidebar${open ? " io-sidebar--open" : ""}`}
      style={{ ["--sidebar-width" as any]: `${width}px` }}
    >
      <button
        className="io-sidebar__toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close sidebar" : "Open sidebar"}
        style={{ transform: `translateX(${toggleOffset}px)` }}
      >
        {label}
      </button>
      <div className="io-sidebar__panel" aria-hidden={!open}>
        <div className="io-sidebar__content">{children}</div>
      </div>
    </aside>
  );
}
