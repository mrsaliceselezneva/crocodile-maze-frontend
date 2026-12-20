import { useState } from "react";
import { Alert, App, Button, Empty, Input, Pagination, Select, Spin, Tooltip } from "antd";
import { InboxOutlined, PlusOutlined, SearchOutlined } from "@ant-design/icons";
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

export default function ItemsPage({ user }: { user: User }) {
    const client = useQueryClient();
    const { message: notices } = App.useApp();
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
            void notices.success(item.is_archived ? text.restoreDone : text.archiveDone);
        },
        onError: error => { void notices.error(error.message); },
        onSettled: () => client.invalidateQueries({ queryKey: key }),
    });

    function onSaved() {
        if (editor?.mode !== "edit") reset();
        setEditor(undefined);
        void notices.success(text.saved);
        void client.invalidateQueries({ queryKey: key });
    }

    return (
        <section className="admin-items" ref={top}>
            <div className="admin-toolbar item-toolbar">
                <Input type="search" aria-label={text.search} placeholder={text.search} maxLength={300} allowClear
                    value={search} onChange={event => setSearch(event.target.value)} prefix={<SearchOutlined aria-hidden="true" />} />
                <Select aria-label={text.fields.category} placeholder={text.allCategories}
                    allowClear value={filter.category} options={optionsFor(text.categories)}
                    onChange={category => update({ category })} />
                <Select aria-label={text.fields.rarity} placeholder={text.allRarities}
                    allowClear value={filter.rarity} options={optionsFor(text.rarities)}
                    onChange={rarity => update({ rarity })} />
                <Tooltip title={filter.archived ? text.closeArchive : text.archiveTitle}>
                    <Button className="item-archive" aria-label={text.archiveTitle} aria-pressed={!!filter.archived}
                        icon={<InboxOutlined aria-hidden="true" />} onClick={() => update({ archived: !filter.archived })} />
                </Tooltip>
                <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} disabled={changeArchive.isPending}
                    onClick={() => setEditor({ mode: "create" })}>{text.create}</Button>
            </div>
            <div className="item-summary">
                <span aria-live="polite">{filter.archived ? text.archiveTitle : text.total} · {data?.count ?? "—"}</span>
                {filtered && <Button type="link" size="small" onClick={reset}>{text.reset}</Button>}
            </div>
            {query.error && !searching && (
                <Alert type="error" showIcon title={query.error.message}
                    action={<Button loading={query.isFetching} onClick={() => void query.refetch()}>{common.retry}</Button>} />
            )}
            {(query.isPending || searching) && (
                <div className="admin-panel item-loading" role="status"><Spin />{common.loading}</div>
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
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={empty} />
                </div>
            ))}
            {data && !searching && data.count > filter.size && (
                <Pagination current={filter.page} pageSize={filter.size} total={data.count}
                    showSizeChanger={false} align="center" responsive
                    onChange={changePage} />
            )}
            {editor && (
                <ItemEditor editor={editor} userId={user.id} onSaved={onSaved} close={() => setEditor(undefined)} />
            )}
        </section>
    );
}
