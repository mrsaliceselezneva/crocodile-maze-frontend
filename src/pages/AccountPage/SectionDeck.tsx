import type { CSSProperties, Ref } from "react";
import Icon from "@/components/Controls/Icon";
import { NavLink } from "react-router";
import { account } from "@/i18n";
import invitations from "@/i18n/ru/invitations.json";
import postText from "@/i18n/ru/posts.json";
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
    unreadPosts?: number;
    latestTitle?: string;
    postTarget?: { id: number; page: number };
    assignmentId?: number;
};

export default function SectionDeck({
    links, current, expanded, toggleRef, onToggle, onSelect, pendingCount, pendingSection,
    unreadPosts = 0, latestTitle, postTarget, assignmentId,
}: Props) {
    const front = current.icon ? current : links[0];
    const label = expanded ? account.menu.collapse : account.menu.expand;
    const notice = pendingSection === "maze" ? invitations.title : account.requests.title;
    const pending = pendingCount > 0 ? `${notice} · ${pendingCount}` : undefined;
    const posts = unreadPosts > 0
        ? [postText.unread, unreadPosts, latestTitle?.trim()].filter(Boolean).join(" · ")
        : undefined;
    const summary = !expanded && [posts, pending].filter(Boolean).join(". ");
    const requestsBadge = pending && <span className="request-count" aria-hidden="true" title={notice}>
        {pendingCount > 99 ? "99+" : pendingCount}
    </span>;
    const postsBadge = posts && <span className="post-count" aria-hidden="true" title={posts}>
        {unreadPosts > 99 ? "99+" : unreadPosts}
    </span>;

    return (
        <nav className="account__nav" aria-label={account.menu.label}>
            <button
                type="button"
                ref={toggleRef}
                className="section-toggle"
                aria-label={label}
                aria-description={summary || undefined}
                title={summary ? `${label} · ${summary}` : label}
                aria-expanded={expanded}
                aria-controls="sections"
                onClick={onToggle}
            >
                {!expanded && requestsBadge}
                {!expanded && postsBadge}
            </button>
            <div id="sections" inert={!expanded}>
                {links.map(({ path, title, icon }, index) => (
                    <NavLink
                        key={path}
                        to={path}
                        state={icon === "home" && postTarget ? { postTarget }
                            : icon === "bag" && assignmentId ? { assignment: assignmentId } : undefined}
                        className="section-link"
                        style={{ "--index": index } as CSSProperties}
                        data-front={path === front.path || undefined}
                        aria-description={icon === pendingSection ? pending : icon === "home" ? posts : undefined}
                        title={icon === "home" ? posts : undefined}
                        onClick={onSelect}
                    >
                        {icon === "home" || icon === "catalog" || icon === "play"
                            ? <span className="account-icon account-icon--line">
                                <Icon name={icon === "catalog" ? "archive" : icon === "play" ? "sword" : icon} />
                            </span>
                            : <span className={`account-icon account-icon--${icon}`} aria-hidden="true" />}
                        <span className="section-link__title">{title}</span>
                        {expanded && icon === pendingSection && requestsBadge}
                        {expanded && icon === "home" && postsBadge}
                    </NavLink>
                ))}
            </div>
        </nav>
    );
}
