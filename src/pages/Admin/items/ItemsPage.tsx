import { useState } from "react";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import Select from "@/components/Controls/Select";
import { useToast } from "@/components/Controls/useToast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminRequest } from "@/api/admin";
import type { User } from "@/api/auth";
import { common, items as text } from "@/i18n";
import { readItemFilter } from "../listFilters";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import ItemEditor from "./ItemEditor";
import ItemList from "./ItemList";
import { listParams, readItem, type Editor, type Item } from "./model";
import "./ItemsPage.css";

const categories = [{ value: undefined, label: text.allCategories }, ...optionsFor(text.categories)];
const rarities = [{ value: undefined, label: text.allRarities }, ...optionsFor(text.rarities)];

export default function ItemsPage({ user }: { user: User }) {
    const client = useQueryClient();
    const notify = useToast();
    const [editor, setEditor] = useState<Editor>();
    const { top, key, query, filter, search, setSearch, searching, update, reset, changePage } =
        useAdminList(user.id, "items", readItemFilter, listParams, readItem);
    const data = query.data;
    const filtered = !!(filter.search || filter.category || filter.rarity);
    const empty = filtered ? text.notFound : filter.archived ? text.archiveEmpty : text.empty;

    const changeArchive = useMutation({
        retry: false,
        networkMode: "always",
        mutationFn: async (item: Item) => {
            const path = `items/${item.id}/`;
            await adminRequest(client, user.id, path + (item.is_archived ? "restore" : "archive"), { method: "POST" });
            if (item.is_archived && "is_active" in item) {
                try {
                    await adminRequest(client, user.id, path, { method: "PATCH", body: { is_active: true } });
                } catch {
                    throw new Error(text.restorePartial);
                }
            }
        },
        onSuccess: (_, item) => {
            notify(item.is_archived ? text.restoreDone : text.archiveDone);
        },
        onError: error => notify(error.message, "error"),
        onSettled: () => client.invalidateQueries({ queryKey: key }),
    });

    function onSaved() {
        if (editor?.mode !== "edit") reset();
        setEditor(undefined);
        notify(text.saved);
        void client.invalidateQueries({ queryKey: key });
    }

    return (
        <section className="admin-items" ref={top}>
            <div className="admin-toolbar item-toolbar">
                <Search label={text.search} value={search} onChange={setSearch} maxLength={300} />
                <Select label={text.fields.category} value={filter.category}
                    options={categories} onChange={category => update({ category })} />
                <Select label={text.fields.rarity} value={filter.rarity}
                    options={rarities} onChange={rarity => update({ rarity })} />
                <button className="maze-button maze-button--icon item-archive" type="button"
                    title={filter.archived ? text.closeArchive : text.archiveTitle} aria-label={text.archiveTitle}
                    aria-pressed={!!filter.archived} onClick={() => update({ archived: !filter.archived })}>
                    <Icon name="archive" />
                </button>
                <button className="maze-button maze-button--accent" type="button" disabled={changeArchive.isPending}
                    onClick={() => setEditor({ mode: "create" })}><Icon name="plus" />{text.create}</button>
            </div>
            <div className="item-summary">
                <span aria-live="polite">{filter.archived ? text.archiveTitle : text.total} · {data?.count ?? "—"}</span>
                {filtered && <button className="maze-button maze-button--quiet" type="button" onClick={reset}>{text.reset}</button>}
                <Pagination page={filter.page} pages={Math.ceil((data?.count ?? 0) / filter.size)}
                    onPage={page => changePage(page, filter.size)} />
            </div>
            {query.error && !searching && (
                <div className="maze-error" role="alert">
                    {query.error.message}
                    <button className="maze-button" type="button" disabled={query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>
                </div>
            )}
            {(query.isPending || searching) && (
                <div className="admin-panel item-loading" role="status">{common.loading}</div>
            )}
            {!searching && data && (data.results.length > 0 ? (
                <ItemList
                    userId={user.id}
                    items={data.results}
                    onEdit={setEditor}
                    onArchive={item => changeArchive.mutate(item)}
                    busy={changeArchive.isPending}
                />
            ) : (
                <div className="admin-panel item-empty">
                    {empty}
                </div>
            ))}
            {editor && (
                <ItemEditor editor={editor} userId={user.id} onSaved={onSaved} close={() => setEditor(undefined)} />
            )}
        </section>
    );
}
