import { useMemo, useState } from "react";
import { useStore } from "zustand";
import katex from "katex";
import "katex/dist/katex.min.css";
import type { SettingsStore } from "./store";

export interface InfoPanelProps {
    store: SettingsStore;
}

export default function InfoPanel({ store }: InfoPanelProps) {
    const [open, setOpen] = useState(false);
    const meta = useStore(store, (state) =>
        state.registry.find((m) => m.name === state.system)
    );
    const info = meta?.info;
    const parameters = meta?.parameters ?? [];
    const equations = info?.equations;

    const renderedEquations = useMemo(() => {
        if (!equations) {
            return "";
        }
        return katex.renderToString(equations, {
            displayMode: true,
            throwOnError: false,
        });
    }, [equations]);

    if (!info) {
        return null;
    }

    return (
      <div className={`info-widget${open ? " open" : ""}`}>
        <button
          type="button"
          className="info-trigger"
          onClick={() => setOpen(true)}
          aria-label="Открыть справку"
          aria-expanded={open}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <circle cx="12" cy="7.8" r="1.25" fill="currentColor" />
            <path d="M12 11v5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>

        <div className="info-panel" role="dialog" aria-label={info.title} aria-hidden={!open}>
          <div
            className="info-header"
            role="button"
            tabIndex={open ? 0 : -1}
            aria-label="Закрыть справку"
            onClick={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(false);
              }
            }}
          >
            <h3>{info.title}</h3>
            <span className="info-close" aria-hidden="true">×</span>
          </div>
          <div className="info-body">
            <p className="info-description">{info.description}</p>
            <div
              className="info-equations"
              dangerouslySetInnerHTML={{ __html: renderedEquations }}
            />
            <h4>Параметры</h4>
            <ul className="info-params">
              {parameters.map((p) => (
                <li key={p.key}>
                  <code>{p.label}</code>
                  {p.description && <span>{p.description}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
}
