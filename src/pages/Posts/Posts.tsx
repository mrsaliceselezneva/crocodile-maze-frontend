import { useId, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import type { User } from "@/api/auth";
import { ChangedPostError, deletePost, getPosts, postLimits, publishPost, updatePost, type Draft, type Post } from "@/api/posts";
import Dialog from "@/components/Controls/Dialog";
import GameTime from "@/components/Controls/GameTime";
import Icon, { type IconName } from "@/components/Controls/Icon";
import TorchArt from "@/components/TorchArt/TorchArt";
import entrance from "@/assets/maze/entrance.png";
import { common } from "@/i18n";
import text from "@/i18n/ru/posts.json";
import { defaultPageSize, pageCount } from "@/pagination";
import { applyChange, parseRules, type Change, type Page } from "./model";
import Dragon from "./Dragon";
import "./Posts.css";

const icons: IconName[] = ["forward", "shield", "heart", "beast", "treasure", "camp"];
const notice = { publish: text.published, edit: text.saved, delete: text.deleted };
type Editor = { kind: "publish" } | { kind: "edit"; post: Post };
type Removal = { kind: "delete"; post: Post };
type Command = (Editor & { draft: Draft }) | Removal;

function Byline({ post, tools }: { post: Post; tools?: ReactNode }) {
    return <div className="post-byline">
        <div className="post-meta">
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

function Rules({ post, student, tools }: { post: Post; student: boolean; tools?: ReactNode }) {
    const content = parseRules(post.body);
    return <article className="post post-rules">
        <header>
            <TorchArt className="post-rules__art" src={entrance} alt="" />
            <Byline post={post} tools={tools} />
            <h2>{post.title}</h2>
            {content && <p>{content.intro}</p>}
            {student && <Link to="/game" className="maze-button maze-button--accent">{text.game}<Icon name="forward" /></Link>}
        </header>
        <div className="post-rules__content">
            {content ? content.sections.map(({ heading, content }, index) =>
                <section key={index}>
                    <h3><Icon name={icons[index] ?? "student"} />{heading}</h3>
                    <p>{content}</p>
                </section>
            ) : <p>{post.body}</p>}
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
                <Rules post={{ ...original, title, body }} student={false} />
            </details>}
        </form>
    </Dialog>;
}

export default function Posts({ user }: { user: User }) {
    const client = useQueryClient();
    const [page, setPage] = useState(1);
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
        },
    });
    const data = query.data;
    const busy = mutation.isPending;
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

    return <section className="post-feed" aria-label={text.title}>
        {user.role === "STUDENT" && page === 1 && <Dragon userId={user.id} />}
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
        {data?.results.map(post => post.is_rules
            ? <Rules key={post.id} post={post} student={user.role === "STUDENT"} tools={tools(post)} />
            : <article className="post post-message" key={post.id}>
                <Byline post={post} tools={tools(post)} />
                <h2>{post.title}</h2>
                <p>{post.body}</p>
            </article>)}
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
