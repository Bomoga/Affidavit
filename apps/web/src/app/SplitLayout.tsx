import { useState, type ReactNode } from 'react';

/**
 * Two-pane split: a sticky courtroom sidebar on the left, case content on the right.
 * Based on mockup 3 (Courtroom Split).
 */
export function SplitLayout({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <div className="split-layout">
      <div className="case-pane">{children}</div>
      <aside className="courtroom-pane" aria-label="Courtroom status">
        {sidebar}
      </aside>
    </div>
  );
}

/**
 * Horizontal tab strip that scrolls to each section. Replaces the old JumpNav with the
 * mockup's tab styling.
 */
export function PaneTabs({ sections }: { sections: readonly (readonly [string, string])[] }) {
  const [active, setActive] = useState(0);
  return (
    <nav className="pane-tabs" aria-label="Sections of this case file">
      {sections.map(([id, label], i) => (
        <a
          key={id}
          href={`#${id}`}
          className={i === active ? 'active' : ''}
          onClick={() => setActive(i)}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
