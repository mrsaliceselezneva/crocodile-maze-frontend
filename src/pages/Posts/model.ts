import type { Post } from "../../api/posts.ts";
import { defaultPageSize } from "../../pagination.ts";

export type Page = { count: number; results: Post[] };
export type Change = { kind: "publish" | "edit" | "delete"; post: Post };

export function applyChange(page: Page, { kind, post }: Change): Page {
    const index = page.results.findIndex(row => row.id === post.id);
    const results = [...page.results];
    if (kind === "publish") {
        if (index >= 0) return page;
        results.splice(results[0]?.is_rules ? 1 : 0, 0, post);
        return { count: page.count + 1, results: results.slice(0, defaultPageSize) };
    }
    if (index < 0 || results[index].revision > post.revision) return page;
    if (kind === "delete") {
        results.splice(index, 1);
        return { count: page.count - 1, results };
    }
    results[index] = post;
    return { count: page.count, results };
}

// Оформляем разделы только при явной структуре. Обычный текст выводим целиком.
export function parseRules(body: string) {
    const [intro, ...blocks] = body.replace(/\r\n?/g, "\n").split("\n\n");
    if (!intro.trim() || !blocks.length) return null;
    const sections = [];
    for (const block of blocks) {
        const split = block.indexOf("\n");
        if (split < 1) return null;
        const heading = block.slice(0, split);
        const content = block.slice(split + 1);
        if (!heading.trim() || !content.trim()) return null;
        sections.push({ heading, content });
    }
    return { intro, sections };
}
