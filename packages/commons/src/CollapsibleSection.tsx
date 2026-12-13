import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

type CollapsibleSectionProps = {
    title: string;
    defaultCollapsed?: boolean;
    variant?: "section" | "panel";
    id?: string;
    ariaLabel?: string;
    children: ReactNode;
};

export default function CollapsibleSection({
    title,
    defaultCollapsed = false,
    variant = "section",
    id,
    ariaLabel,
    children,
}: CollapsibleSectionProps) {
    const [collapsed, setCollapsed] = useState(defaultCollapsed);
    const [animating, setAnimating] = useState(false);
    const animTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
        };
    }, []);

    const toggle = () => {
        if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
        setAnimating(true);
        setCollapsed((prev) => !prev);
        animTimerRef.current = window.setTimeout(() => setAnimating(false), 300);
    };
    const label = ariaLabel ?? title;
    const toggleAriaLabel = `${collapsed ? "Развернуть" : "Свернуть"} ${label}`;

    const headerProps = {
        role: "button",
        tabIndex: 0,
        "aria-expanded": !collapsed,
        "aria-label": toggleAriaLabel,
        onClick: toggle,
        onKeyDown: (e: KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle();
            }
        },
    };

    if (variant === "panel") {
        return (
          <div id={id} className={`${collapsed ? "collapsed" : ""} ${animating ? "animating" : ""}`.trim()}>
            <div className="panel-header" {...headerProps}>
              <h3>{title}</h3>
              <span className="panel-toggle" aria-hidden="true">
                {collapsed ? "▸" : "▾"}
              </span>
            </div>
            <div className="panel-body-clip">
              <div className="panel-body" {...(collapsed ? { inert: true } : {})}>
                <div className="panel-body-inner">{children}</div>
              </div>
            </div>
          </div>
        );
    }

    return (
      <section>
        <div className="section-header" {...headerProps}>
          <h4>{title}</h4>
          <span aria-hidden="true">{collapsed ? "▸" : "▾"}</span>
        </div>
        {!collapsed && <div className="section-body">{children}</div>}
      </section>
    );
}
