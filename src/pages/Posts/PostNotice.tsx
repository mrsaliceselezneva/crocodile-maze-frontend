import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import Icon from "@/components/Controls/Icon";
import text from "@/i18n/ru/posts.json";
import type { UnreadPosts } from "./unreadQuery";
import "./PostNotice.css";

type Props = { userId: number; latest: NonNullable<UnreadPosts["latest"]>; covered: boolean };

export default function PostNotice({ userId, latest, covered }: Props) {
    const { id, title, page } = latest;
    const key = "maze.post-notice." + userId;
    // Закрытие подсказки в этой вкладке не меняет счётчик на сервере.
    const [dismissed, setDismissed] = useState(() => {
        try { return sessionStorage.getItem(key) === String(id); } catch { return false; }
    });
    const [paused, setPaused] = useState(false);
    const dismiss = useCallback(() => {
        setDismissed(true);
        try { sessionStorage.setItem(key, String(id)); } catch { /* Хранилище отключено. */ }
    }, [key, id]);
    useEffect(() => {
        if (covered || paused || dismissed) return;
        const timer = window.setTimeout(dismiss, 10_000);
        return () => window.clearTimeout(timer);
    }, [covered, paused, dismissed, dismiss]);

    if (covered || dismissed) return null;
    return <aside className="post-notice" aria-label={text.newNotice}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <Link to="/" state={{ postTarget: { id, page } }}>
            <Icon name="bell" />
            <span role="status"><strong>{text.newNotice}</strong><span>{title}</span></span>
        </Link>
        <button type="button" aria-label={text.dismissNotice} title={text.dismissNotice} onClick={dismiss}>
            <Icon name="close" />
        </button>
    </aside>;
}
