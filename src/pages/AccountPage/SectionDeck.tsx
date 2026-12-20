import type { CSSProperties, Ref } from "react";
import { HomeOutlined } from "@ant-design/icons";
import { Link } from "react-router";
import { account } from "@/i18n";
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
};

export default function SectionDeck({ links, current, expanded, toggleRef, onToggle, onSelect, pendingCount }: Props) {
    const front = links.find(link => link.icon === current.icon) ?? links[0];
    const label = expanded ? account.menu.collapse : account.menu.expand;
    const badge = pendingCount > 0
        ? <span className="request-count" title={account.requests.title}>{pendingCount}</span>
        : null;

    return (
        <nav className="account__nav" aria-label={account.menu.label}>
            <button
                type="button"
                ref={toggleRef}
                className="section-toggle"
                aria-label={label}
                aria-description={!expanded && pendingCount ? `${account.requests.title} · ${pendingCount}` : undefined}
                title={label}
                aria-expanded={expanded}
                aria-controls="sections"
                onClick={onToggle}
            >
                {!expanded && badge}
            </button>
            <div id="sections" inert={!expanded}>
                {links.map(({ path, title, icon }, index) => (
                    <Link
                        key={path}
                        to={path}
                        className={path === front.path && current.icon ? "section-link active" : "section-link"}
                        aria-current={path === front.path && current.icon ? "page" : undefined}
                        style={{ "--index": index } as CSSProperties}
                        data-front={path === front.path || undefined}
                        onClick={onSelect}
                    >
                        {icon === "home"
                            ? <HomeOutlined className="account-icon account-icon--home" aria-hidden="true" />
                            : <span className={`account-icon account-icon--${icon}`} aria-hidden="true" />}
                        <span className="section-link__title">{title}</span>
                        {expanded && icon === "student" && badge}
                    </Link>
                ))}
            </div>
        </nav>
    );
}
