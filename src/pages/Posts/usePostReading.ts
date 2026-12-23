import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Page } from "./model";
import { markPostsRead, type UnreadPosts } from "./unreadQuery";

// Подтверждаем только заголовки, которые видны достаточно долго, в активной вкладке.
export function usePostReading(userId: number, data: Page | undefined, unread: UnreadPosts | undefined, paused: boolean) {
    const client = useQueryClient();
    const feed = useRef<HTMLElement>(null);
    const { mutate, isPending, error } = useMutation({
        mutationFn: (ids: number[]) => markPostsRead(client, userId, ids),
        retry: false, networkMode: "always",
    });
    const ids = unread?.ids;
    useEffect(() => {
        const container = feed.current;
        if (!container || paused || !data || !ids?.length || isPending || error
            || typeof IntersectionObserver === "undefined") return;
        const headings = container.querySelectorAll<HTMLElement>("[data-new-post]");
        if (!headings.length) return;
        const visible = new Set<number>();
        let timer: number | undefined;
        function clear() {
            window.clearTimeout(timer);
            visible.clear();
        }
        const observer = new IntersectionObserver(entries => {
            if (document.hidden) return;
            for (const entry of entries) {
                const id = Number((entry.target as HTMLElement).dataset.newPost);
                if (entry.isIntersecting && entry.intersectionRatio >= .5) visible.add(id);
                else visible.delete(id);
            }
            window.clearTimeout(timer);
            if (visible.size) timer = window.setTimeout(() => {
                if (!document.hidden && !document.querySelector("dialog[open]")) mutate([...visible]);
            }, 2500);
        }, { rootMargin: "-100px 0px 0px", threshold: .5 });

        function watch() {
            clear();
            observer.disconnect();
            if (!document.hidden) headings.forEach(heading => observer.observe(heading));
        }
        watch();
        document.addEventListener("visibilitychange", watch);
        return () => {
            document.removeEventListener("visibilitychange", watch);
            clear();
            observer.disconnect();
        };
    }, [data, ids, paused, isPending, error, mutate]);

    return { feed, markAll: () => { if (ids?.length && !isPending) mutate(ids); }, isPending, error };
}
