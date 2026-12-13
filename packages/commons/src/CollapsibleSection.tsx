import { useState, type KeyboardEvent, type ReactNode } from "react";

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
    const toggle = () => setCollapsed((prev) => !prev);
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
          <div id={id}>
            <div className="panel-header" {...headerProps}>
              <h3>{title}</h3>
              <span className="panel-toggle" aria-hidden="true">
                {collapsed ? "▸" : "▾"}
              </span>
            </div>
            {!collapsed && <div className="panel-body">{children}</div>}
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

