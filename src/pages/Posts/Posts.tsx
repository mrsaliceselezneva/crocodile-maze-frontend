import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import type { User } from "@/api/auth";
import { ChangedPostError, deletePost, getPosts, postLimits, publishPost, updatePost, type Draft, type Post } from "@/api/posts";
import Dialog from "@/components/Controls/Dialog";
import GameTime from "@/components/Controls/GameTime";
import Icon from "@/components/Controls/Icon";
import { common } from "@/i18n";
import text from "@/i18n/ru/posts.json";
import { defaultPageSize, pageCount } from "@/pagination";
import { gamePath } from "../AccountPage/routes";
import { applyChange, parseRules, type Change, type Page } from "./model";
import { unreadQuery, type UnreadPosts } from "./unreadQuery";
import { usePostReading } from "./usePostReading";
import "./Posts.css";

const notice = { publish: text.published, edit: text.saved, delete: text.deleted };
type Editor = { kind: "publish" } | { kind: "edit"; post: Post };
type Removal = { kind: "delete"; post: Post };
type Command = (Editor & { draft: Draft }) | Removal;

function Byline({ post, tools, unread }: { post: Post; tools?: ReactNode; unread?: boolean }) {
    return <div className="post-byline">
        <div className="post-meta">
            {unread && <span className="post-new">{text.unreadLabel}</span>}
            {post.is_rules && <span className="post-pin">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m14 3 7 7-2 2-1-1-5 5v4l-9-9h4l5-5-1-1ZM8.5 15.5 3 21" />
                </svg>{text.pinned}
            </span>}
            <strong>{post.author || text.author}</strong>
            <GameTime at={post.created_at} longDate />
        </div>
        {tools}
    </div>;
}

function Article({ post, playPath, tools, preview = false, unread = false }: {
    post: Post; playPath?: string; tools?: ReactNode; preview?: boolean; unread?: boolean;
}) {
    const [expanded, setExpanded] = useState(preview || !post.is_rules);
    const bodyId = useId();
    const rules = post.is_rules && parseRules(post.body);
    const game = post.is_rules && playPath &&
        <Link to={playPath} className="maze-button maze-button--accent">{text.game}<Icon name="forward" /></Link>;
    return <article className={post.is_rules ? "post post-rules" : "post"} id={preview ? undefined : "post-" + post.id}>
        <Byline post={post} tools={game && tools
            ? <div className="post-play-actions">{game}{tools}</div> : game || tools} unread={unread} />
        <h2 data-new-post={unread ? post.id : undefined}>{preview ? post.title :
            <button type="button" className="post-toggle" aria-expanded={expanded} aria-controls={bodyId}
                onClick={() => setExpanded(current => !current)}>
                <span>{post.title}</span><Icon name="chevron" />
            </button>}
        </h2>
        <div id={bodyId} className="post-content" hidden={!expanded}>
            {rules ? <>
                <p>{rules.intro}</p>
                {rules.sections.map(({ heading, content }, index) =>
                    <section key={index}><h3>{heading}</h3><p>{content}</p></section>)}
            </> : <p>{post.body}</p>}
        </div>
    </article>;
}

type DialogProps = { busy: boolean; error: Error | null; close: () => void };

function PostEditor({ original, busy, error, close, save }: DialogProps & {
    original?: Post; save: (draft: Draft) => void;
}) {
    const form = useId();
    const [title, setTitle] = useState(original?.title ?? "");
    const [body, setBody] = useState(original?.body ?? "");
    const rules = original?.is_rules;
    const headingSize = Array.from(title.trim()).length;
    const bodySize = Array.from(body.trim()).length;
    const tooLong = headingSize > postLimits.title || bodySize > postLimits.body;
    const changed = title.trim() !== original?.title || body.trim() !== original?.body;
    const valid = headingSize && bodySize && !tooLong && changed && !(error instanceof ChangedPostError);
    return <Dialog title={rules ? text.editRules : original ? text.editPost : text.newPost}
        className="post-dialog" closeOnBackdrop={false} busy={busy} onClose={close} footer={<>
            {tooLong && <p role="alert" className="maze-error">{text.tooLong}</p>}
            {error && !tooLong && <p role="alert" className="maze-error">{error.message}
                {error instanceof ChangedPostError && <> {text.copyDraft}</>}</p>}
            <button className="maze-button" type="button" disabled={busy} onClick={close}>{text.cancel}</button>
            <button className="maze-button maze-button--accent" type="submit" form={form}
                disabled={!valid || busy}>{original ? text.save : text.publish}</button>
        </>}>
        <form id={form} onSubmit={event => {
            event.preventDefault();
            if (valid && !busy) save({ title, body });
        }}>
            <div className="maze-field">
                <div className="post-label">
                    <label htmlFor={form + "-title"}>{text.heading}</label>
                    <small>{headingSize} / {postLimits.title}</small>
                </div>
                <input id={form + "-title"} className="maze-input" value={title} onChange={event => setTitle(event.target.value)}
                    aria-invalid={headingSize > postLimits.title} required disabled={busy} />
            </div>
            <div className="maze-field">
                <div className="post-label">
                    <label htmlFor={form + "-body"}>{text.body}</label>
                    <small>{bodySize} / {postLimits.body}</small>
                </div>
                {rules && <span id={form + "-hint"} className="post-hint">{text.rulesHint}</span>}
                <textarea id={form + "-body"} className="maze-input" value={body} onChange={event => setBody(event.target.value)}
                    aria-describedby={rules ? form + "-hint" : undefined} aria-invalid={bodySize > postLimits.body}
                    required disabled={busy} />
            </div>
            {rules && <details className="post-preview">
                <summary>{text.preview}</summary>
                <Article post={{ ...original, title, body }} preview />
            </details>}
        </form>
    </Dialog>;
}

type FeedProps = {
    user: User;
    unread?: UnreadPosts;
    target?: { id: number; page: number };
    covered?: boolean;
};

export default function Posts({ user, unread, target, covered }: FeedProps) {
    const client = useQueryClient();
    const [page, setPage] = useState(target?.page ?? 1);
    const arrival = useRef(target?.id);
    const [dialog, setDialog] = useState<Editor | Removal>();
    const sending = useRef(false);
    const admin = user.role === "ADMIN";
    const key = ["posts", user.id];
    const query = useQuery({
        queryKey: [...key, page],
        queryFn: ({ signal }) => getPosts(client, user.id, page, signal),
        retry: false, gcTime: 0, networkMode: "always", refetchInterval: page === 1 ? 30_000 : false,
    });
    function openPage(index: number) {
        setPage(index);
        window.scrollTo({ top: 0 });
    }
    const mutation = useMutation({
        mutationFn: async (command: Command): Promise<Change> => {
            const { kind } = command;
            if (kind === "publish") return { kind, post: await publishPost(client, user.id, command.draft) };
            if (kind === "edit") return { kind, post: await updatePost(client, user.id, command.post, command.draft) };
            await deletePost(client, user.id, command.post);
            return command;
        },
        retry: false, networkMode: "always",
        onSuccess: async change => {
            await client.cancelQueries({ queryKey: key });
            const target = change.kind === "publish" ? 1 : page;
            const updated = client.setQueryData<Page>([...key, target], current => current && applyChange(current, change));
            setDialog(undefined);
            if (change.kind === "publish") openPage(1);
            if (change.kind === "delete" && updated && page > pageCount(updated.count, defaultPageSize)) {
                openPage(pageCount(updated.count, defaultPageSize));
            }
        },
        onSettled: () => {
            sending.current = false;
            void client.invalidateQueries({ queryKey: key });
            void client.invalidateQueries({ queryKey: unreadQuery(client, user.id).queryKey });
        },
    });
    const data = query.data;
    const busy = mutation.isPending;
    const reading = usePostReading(user.id, data, unread, !!dialog || !!covered);
    const latest = unread?.latest;
    useEffect(() => {
        if (!data || !arrival.current) return;
        const article = document.getElementById("post-" + arrival.current);
        arrival.current = undefined;
        if (article) {
            article.scrollIntoView({ block: "start" });
            article.querySelector<HTMLButtonElement>(".post-toggle")?.focus({ preventScroll: true });
        }
    }, [data]);
    function open(next: Editor | Removal) {
        mutation.reset();
        setDialog(next);
    }
    function send(command: Command) {
        if (!admin || sending.current) return;
        sending.current = true;
        mutation.mutate(command);
    }
    const close = () => setDialog(undefined);
    function tools(post: Post) {
        if (!admin) return null;
        return <div className="post-actions">
            {(["edit", "delete"] as const).map(kind =>
                <button key={kind} type="button" className="maze-button maze-button--icon" title={text[kind]}
                    aria-label={text[kind] + " «" + post.title + "»"} aria-haspopup="dialog"
                    disabled={busy} onClick={() => open({ kind, post })}>
                    <Icon name={kind === "edit" ? "edit" : "trash"} />
                </button>)}
        </div>;
    }

    return <section ref={reading.feed} className="post-feed" aria-label={text.title}>
        {!!unread?.ids.length && <div className="post-unread">
            <Link to="/" state={{ postTarget: latest ? { id: latest.id, page: latest.page } : undefined }}
                title={latest?.title}>
                <Icon name="bell" /><span role="status">{text.unread} · {unread.ids.length}</span>
            </Link>
            <button type="button" disabled={reading.isPending} onClick={reading.markAll}>
                <Icon name="check" />{text.readAll}
            </button>
            {reading.error && <p role="alert" className="maze-error">{text.readError}</p>}
        </div>}
        {admin && <div className="post-tools">
            {mutation.isSuccess && <span role="status"><Icon name="check" /> {notice[mutation.data.kind]}</span>}
            <button type="button" className="maze-button maze-button--accent" disabled={busy}
                onClick={() => open({ kind: "publish" })}><Icon name="plus" />{text.newPost}</button>
        </div>}
        {query.isPending && <p role="status">{common.loading}</p>}
        {query.error && <p role="alert" className="maze-error">{query.error.message}{" "}
            <button type="button" className="maze-button" disabled={query.isFetching}
                onClick={() => void query.refetch()}>{common.retry}</button>
        </p>}
        {data && !data.results.length && <p>{text.empty}</p>}
        {data?.results.map(post =>
            <Article key={post.id} post={post} playPath={gamePath(user.role)} tools={tools(post)}
                unread={!post.is_rules && unread?.ids.includes(post.id)} />)}
        {data && (page > 1 || data.count > defaultPageSize) && <nav aria-label={common.pagination}>
            <button type="button" className="maze-button" disabled={page === 1}
                onClick={() => openPage(page - 1)}><Icon name="back" />{text.newer}</button>
            <button type="button" className="maze-button" disabled={page * defaultPageSize >= data.count}
                onClick={() => openPage(page + 1)}>{text.older}<Icon name="forward" /></button>
        </nav>}
        {admin && dialog && (dialog.kind === "delete"
            ? <Dialog title={text.deleteTitle.replace("{name}", () => dialog.post.title)}
                className="post-delete" busy={busy} onClose={close} footer={<>
                    <button className="maze-button" type="button" disabled={busy} onClick={close}>{text.cancel}</button>
                    <button className="maze-button maze-button--primary" type="button"
                        disabled={busy || mutation.error instanceof ChangedPostError}
                        onClick={() => send(dialog)}>{text.delete}</button>
                </>}>
                <p>{dialog.post.is_rules ? text.deleteRulesHint : text.deleteHint}</p>
                {mutation.error && <p role="alert" className="maze-error">{mutation.error.message}</p>}
            </Dialog>
            : <PostEditor original={dialog.kind === "edit" ? dialog.post : undefined}
                busy={busy} error={mutation.error} close={close} save={draft => send({ ...dialog, draft })} />)}
    </section>;
}
