import type { QueryClient } from "@tanstack/react-query";
import { withAdminAccess, withUserAccess } from "../auth/session.ts";
import text from "../i18n/ru/posts.json" with { type: "json" };
import { defaultPageSize } from "../pagination.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";

export type Post = {
    id: number;
    title: string;
    body: string;
    author: string | null;
    is_rules: boolean;
    created_at: string;
};

function readPost(value: unknown): Post {
    const { id, title, body, author, is_rules, created_at } = (value ?? {}) as Partial<Post>;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1
        || typeof title !== "string" || !title.trim() || typeof body !== "string" || !body.trim()
        || (author !== null && (typeof author !== "string" || !author.trim()))
        || typeof is_rules !== "boolean" || typeof created_at !== "string" || !Number.isFinite(Date.parse(created_at))) {
        throw new Error(text.invalid);
    }
    return { id, title, body, author, is_rules, created_at };
}

async function readResponse(response: Response, fallback: string, signal?: AbortSignal) {
    const data = await response.json().catch(() => null);
    signal?.throwIfAborted();
    if (!response.ok) {
        const messages = response.status < 500
            ? [data?.detail, data?.non_field_errors, data?.title, data?.body].flatMap(validationMessages) : [];
        throw new Error([...new Set(messages)].join(" ") || fallback);
    }
    return data;
}

export async function getPosts(client: QueryClient, userId: number, page: number, signal: AbortSignal):
    Promise<{ count: number; results: Post[] }> {
    signal.throwIfAborted();
    if (!Number.isSafeInteger(page) || page < 1) throw new Error(text.invalid);
    const query = new URLSearchParams({ page: String(page), page_size: String(defaultPageSize) });
    return withUserAccess(client, userId, async access => {
        const response = await authorizedRequest("", access, {
            scope: "posts", method: "GET", signal, query, allowMissing: true,
        });
        const data = await readResponse(response, text.error, signal);
        if (!Array.isArray(data?.results) || data.results.length > defaultPageSize
            || !Number.isSafeInteger(data.count) || data.count < data.results.length) throw new Error(text.invalid);
        return { count: data.count, results: data.results.map(readPost) };
    });
}

export async function publishPost(client: QueryClient, userId: number, post: Pick<Post, "title" | "body">): Promise<Post> {
    return withAdminAccess(client, userId, async access => {
        const title = post.title.trim();
        const body = post.body.trim();
        if (!title || !body) throw new Error(text.required);
        if (Array.from(title).length > 150 || Array.from(body).length > 10_000) throw new Error(text.tooLong);
        const response = await authorizedRequest("", access, {
            scope: "posts", method: "POST", allowMissing: true,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, body }),
        });
        return readPost(await readResponse(response, text.publishError));
    });
}
