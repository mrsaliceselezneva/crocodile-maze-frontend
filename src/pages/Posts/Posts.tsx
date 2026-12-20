import { useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import type { User } from "@/api/auth";
import { getPosts, publishPost, type Post } from "@/api/posts";
import Dialog from "@/components/Controls/Dialog";
import Icon, { type IconName } from "@/components/Controls/Icon";
import { common } from "@/i18n";
import text from "@/i18n/ru/posts.json";
import { defaultPageSize } from "@/pagination";
import "./Posts.css";

const date = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Moscow" });
const icons: IconName[] = ["forward", "shield", "heart", "beast", "treasure", "camp"];

function Byline({ post }: { post: Post }) {
    return <div className="post-byline">
        <strong>{post.author || text.author}</strong>
        <time dateTime={post.created_at}>{date.format(new Date(post.created_at))}</time>
    </div>;
}

function Rules({ post, student }: { post: Post; student: boolean }) {
    const [intro, ...sections] = post.body.split(/\n\s*\n/);
    return <article className="post post-rules">
        <header>
            <Byline post={post} />
            <h2>{post.title}</h2>
            <p>{intro}</p>
            {student && <Link to="/game" className="maze-button maze-button--accent">{text.game}<Icon name="forward" /></Link>}
        </header>
        <div className="post-rules__content">
            {sections.map((section, index) => {
                const [heading, ...paragraphs] = section.split("\n");
                return <section key={heading}>
                    <h3><Icon name={icons[index] ?? "student"} />{heading}</h3>
                    {paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
                </section>;
            })}
        </div>
    </article>;
}

type Page = Awaited<ReturnType<typeof getPosts>>;

export default function Posts({ user }: { user: User }) {
    const client = useQueryClient();
    const [page, setPage] = useState(1);
    const [writing, compose] = useState(false);
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const sending = useRef(false);
    const form = useId();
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
    const publish = useMutation({
        mutationFn: () => publishPost(client, user.id, { title, body }),
        retry: false, networkMode: "always",
        onSuccess: async post => {
            await client.cancelQueries({ queryKey: key });
            client.setQueryData<Page>([...key, 1], current => {
                if (!current || current.results.some(row => row.id === post.id)) return current;
                return { count: current.count + 1, results: [post, ...current.results].slice(0, defaultPageSize) };
            });
            compose(false);
            setTitle("");
            setBody("");
            openPage(1);
            void client.invalidateQueries({ queryKey: key });
        },
        onSettled: () => { sending.current = false; },
    });
    const data = query.data;
    const valid = title.trim() && body.trim();
    return <section className="post-feed" aria-label={text.title}>
        {admin && <div className="post-tools">
            {publish.isSuccess && page === 1 && <span role="status"><Icon name="check" /> {text.published}</span>}
            <button type="button" className="maze-button maze-button--accent"
                onClick={() => { publish.reset(); compose(true); }}><Icon name="plus" />{text.newPost}</button>
        </div>}
        {query.isPending && <p role="status">{common.loading}</p>}
        {query.error && <p role="alert" className="maze-error">{query.error.message}{" "}
            <button type="button" className="maze-button" disabled={query.isFetching}
                onClick={() => void query.refetch()}>{common.retry}</button>
        </p>}
        {data && !data.results.length && <p>{text.empty}</p>}
        {data?.results.map(post => post.is_rules
            ? <Rules key={post.id} post={post} student={user.role === "STUDENT"} />
            : <article className="post post-message" key={post.id}>
                <Byline post={post} />
                <h2>{post.title}</h2>
                <p>{post.body}</p>
            </article>)}
        {data && (page > 1 || data.count > defaultPageSize) && <nav aria-label={common.pagination}>
            <button type="button" className="maze-button" disabled={page === 1}
                onClick={() => openPage(page - 1)}><Icon name="back" />{text.newer}</button>
            <button type="button" className="maze-button" disabled={page * defaultPageSize >= data.count}
                onClick={() => openPage(page + 1)}>{text.older}<Icon name="forward" /></button>
        </nav>}
        {admin && writing && <Dialog title={text.newPost} className="post-dialog" closeOnBackdrop={false}
            busy={publish.isPending} onClose={() => compose(false)} footer={<>
                <button className="maze-button" type="button" disabled={publish.isPending}
                    onClick={() => compose(false)}>{text.cancel}</button>
                <button className="maze-button maze-button--accent" type="submit"
                    form={form} disabled={!valid || publish.isPending}>{text.publish}</button>
            </>}>
            <form id={form} onSubmit={event => {
                event.preventDefault();
                if (sending.current || !valid) return;
                sending.current = true;
                publish.mutate();
            }}>
                <label className="maze-field">{text.heading}
                    <input className="maze-input" value={title} onChange={event => setTitle(event.target.value)}
                        maxLength={150} required disabled={publish.isPending} />
                </label>
                <label className="maze-field">{text.body}
                    <textarea className="maze-input" value={body} onChange={event => setBody(event.target.value)}
                        maxLength={10000} required disabled={publish.isPending} />
                </label>
                {publish.error && <p className="maze-error" role="alert">{publish.error.message}</p>}
            </form>
        </Dialog>}
    </section>;
}
