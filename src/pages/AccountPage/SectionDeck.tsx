import type { CSSProperties, Ref } from "react";
import Icon from "@/components/Controls/Icon";
import { NavLink } from "react-router";
import { account } from "@/i18n";
import invitations from "@/i18n/ru/invitations.json";
import type { AccountPageInfo } from "./routes";
import "./icons.css";
import "./SectionDeck.css";

type Props = {
    links: AccountPageInfo[];
    current: AccountPageInfo;
    expanded: boolean;
    toggleRef: Ref<HTMLButtonElement>;
    onToggle: () => void;
    onSelect: () => void;
    pendingCount: number;
    pendingSection: "users" | "maze";
};

export default function SectionDeck({ links, current, expanded, toggleRef, onToggle, onSelect, pendingCount, pendingSection }: Props) {
    const front = current.icon ? current : links[0];
    const label = expanded ? account.menu.collapse : account.menu.expand;
    const notice = pendingSection === "maze" ? invitations.title : account.requests.title;
    const badge = pendingCount > 0
        ? <span className="request-count" title={notice}>{pendingCount}</span>
        : null;

    return (
        <nav className="account__nav" aria-label={account.menu.label}>
            <button
                type="button"
                ref={toggleRef}
                className="section-toggle"
                aria-label={label}
                aria-description={!expanded && pendingCount ? `${notice} · ${pendingCount}` : undefined}
                title={label}
                aria-expanded={expanded}
                aria-controls="sections"
                onClick={onToggle}
            >
                {!expanded && badge}
            </button>
            <div id="sections" inert={!expanded}>
                {links.map(({ path, title, icon }, index) => (
                    <NavLink
                        key={path}
                        to={path}
                        className="section-link"
                        style={{ "--index": index } as CSSProperties}
                        data-front={path === front.path || undefined}
                        aria-description={icon === pendingSection && pendingCount ? notice : undefined}
                        onClick={onSelect}
                    >
                        {icon === "home" || icon === "catalog"
                            ? <span className="account-icon account-icon--line"><Icon name={icon === "home" ? icon : "archive"} /></span>
                            : <span className={`account-icon account-icon--${icon}`} aria-hidden="true" />}
                        <span className="section-link__title">{title}</span>
                        {expanded && icon === pendingSection && badge}
                    </NavLink>
                ))}
            </div>
        </nav>
    );
}
