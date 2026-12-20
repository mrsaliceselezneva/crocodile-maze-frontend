import { useState } from "react";
import { Alert, App, Button, Empty, Input, Pagination, Segmented, Select, Spin } from "antd";
import { AppstoreOutlined, PlusOutlined, SearchOutlined, TableOutlined } from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminRequest } from "@/api/admin";
import type { User } from "@/api/auth";
import { common, items as text } from "@/i18n";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import ItemEditor from "./ItemEditor";
import ItemList from "./ItemList";
import { initialFilters, listParams, readItem, type Editor, type Item } from "./model";
import "./ItemsPage.css";

type View = "grid" | "table";

export default function ItemsPage({ user }: { user: User }) {
    const client = useQueryClient();
    const { message: notices } = App.useApp();
    const [view, setView] = useState<View>("grid");
    const [editor, setEditor] = useState<Editor>();
    const { top, key, query, filter, search, setSearch, searching, update, reset, changePage } =
        useAdminList(user.id, "items", initialFilters, listParams, readItem);
    const data = query.data;
    const filtered = !!(filter.search || filter.category || filter.rarity || filter.active);

    const changeStatus = useMutation({
        retry: false,
        networkMode: "always",
        mutationFn: (item: Item) => adminRequest<void>(client, user.id,
            `items/${item.id}/${item.is_archived ? "restore" : "archive"}/`, { method: "POST" }),
        onSuccess: (_, item) => {
            void notices.success(item.is_archived ? text.restoreDone : text.archiveDone);
            return client.invalidateQueries({ queryKey: key });
        },
        onError: error => { void notices.error(error.message); },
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
                <Select aria-label={text.fields.status} placeholder={text.allStates}
                    allowClear value={filter.active} onChange={active => update({ active })}
                    options={[
                        { value: "true", label: text.active },
                        { value: "false", label: text.inactive },
                        { value: "archived", label: text.archived },
                    ]} />
                <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} disabled={changeStatus.isPending}
                    onClick={() => setEditor({ mode: "create" })}>{text.create}</Button>
            </div>
            <div className="item-toolbar__view">
                <span aria-live="polite">{text.total} · {data?.count ?? "—"}</span>
                {filtered && <Button type="link" size="small" onClick={reset}>{text.reset}</Button>}
                <Segmented<View>
                    value={view}
                    onChange={setView}
                    options={[
                        { value: "grid", icon: <AppstoreOutlined aria-hidden="true" />, title: text.grid, label: text.grid },
                        { value: "table", icon: <TableOutlined aria-hidden="true" />, title: text.table, label: text.table },
                    ]}
                />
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
                    grid={view === "grid"}
                    onEdit={setEditor}
                    onStatus={item => changeStatus.mutate(item)}
                    busy={changeStatus.isPending}
                />
            ) : (
                <div className="admin-panel item-empty">
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={filtered ? text.notFound : text.empty} />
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
