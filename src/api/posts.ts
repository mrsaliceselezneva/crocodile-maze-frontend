import type { QueryClient } from "@tanstack/react-query";
import { withAdminAccess, withUserAccess } from "../auth/session.ts";
import text from "../i18n/ru/posts.json" with { type: "json" };
import { defaultPageSize } from "../pagination.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";

export type Post = {
    id: number;
    revision: number;
    title: string;
    body: string;
    author: string | null;
    is_rules: boolean;
    created_at: string;
};
export type Draft = Pick<Post, "title" | "body">;
export const postLimits = { title: 150, body: 10_000 };
type Version = Pick<Post, "id" | "revision">;

export class ChangedPostError extends Error {}

function isPositiveId(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readPost(value: unknown): Post {
    const { id, revision, title, body, author, is_rules, created_at } = (value ?? {}) as Partial<Post>;
    if (!isPositiveId(id) || !isPositiveId(revision)
        || typeof title !== "string" || !title.trim() || typeof body !== "string" || !body.trim()
        || (author !== null && (typeof author !== "string" || !author.trim()))
        || typeof is_rules !== "boolean" || typeof created_at !== "string" || !Number.isFinite(Date.parse(created_at))) {
        throw new Error(text.invalid);
    }
    return { id, revision, title, body, author, is_rules, created_at };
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

function postBody(post: Draft) {
    const title = post.title.trim();
    const body = post.body.trim();
    if (!title || !body) throw new Error(text.required);
    if (Array.from(title).length > postLimits.title || Array.from(body).length > postLimits.body) throw new Error(text.tooLong);
    return JSON.stringify({ title, body });
}

export async function publishPost(client: QueryClient, userId: number, post: Draft): Promise<Post> {
    return withAdminAccess(client, userId, async access => {
        const response = await authorizedRequest("", access, {
            scope: "posts", method: "POST", allowMissing: true,
            headers: { "Content-Type": "application/json" },
            body: postBody(post),
        });
        return readPost(await readResponse(response, text.publishError));
    });
}

async function changePost(access: string, version: Version, command: { method: "PATCH"; changes: Draft } | { method: "DELETE" }) {
    if (!isPositiveId(version.id) || !isPositiveId(version.revision)) throw new Error(text.invalid);
    const response = await authorizedRequest(String(version.id), access, {
        scope: "posts", allowMissing: true,
        query: new URLSearchParams({ revision: String(version.revision) }),
        method: command.method,
        ...(command.method === "PATCH" && {
            headers: { "Content-Type": "application/json" }, body: postBody(command.changes),
        }),
    });
    if (response.status === 404) throw new ChangedPostError(text.missing);
    if (response.status === 409) throw new ChangedPostError(text.conflict);
    return response;
}

export function updatePost(client: QueryClient, userId: number, version: Version, changes: Draft): Promise<Post> {
    return withAdminAccess(client, userId, async access => {
        const response = await changePost(access, version, { method: "PATCH", changes });
        const post = readPost(await readResponse(response, text.updateError));
        if (post.id !== version.id || post.revision <= version.revision) throw new Error(text.invalid);
        return post;
    });
}

export function deletePost(client: QueryClient, userId: number, version: Version): Promise<void> {
    return withAdminAccess(client, userId, async access => {
        const response = await changePost(access, version, { method: "DELETE" });
        if (!response.ok) await readResponse(response, text.deleteError);
        if (response.status !== 204) throw new Error(text.invalid);
    });
}
