import { useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "@/api/auth";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import Select from "@/components/Controls/Select";
import { useToast } from "@/components/Controls/useToast";
import { account, common, items, monsters as text } from "@/i18n";
import { useCatalogChange } from "../catalog/useCatalogChange";
import { readMonsterFilter } from "../listFilters";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import MonsterEditor from "./MonsterEditor";
import MonsterList from "./MonsterList";
import { listParams, readMonster, type Editor } from "./model";
import "./MonstersPage.css";

const kinds = [{ value: undefined, label: text.allKinds }, ...optionsFor(text.kinds)];
const brains = [{ value: undefined, label: text.allBrains }, ...optionsFor(text.intelligence)];

export default function MonstersPage({ user, heading }: { user: User; heading: HTMLElement }) {
    const [editor, setEditor] = useState<Editor>();
    const [selectedId, setSelectedId] = useState<number>();
    const { change, refresh } = useCatalogChange("monsters", user.id);
    const notify = useToast();
    const { top, query, filter, search, setSearch, searching, update, reset, changePage } =
        useAdminList(user.id, "monsters", readMonsterFilter, listParams, readMonster);
    const filtered = !!(filter.search.trim() || filter.intelligence || filter.kind);
    const empty = filtered ? text.notFound : filter.archived ? text.archiveEmpty : text.empty;

    function openEditor(next?: Editor) {
        setEditor(next);
        window.scrollTo({ top: 0 });
    }

    if (editor) {
        return (
            <MonsterEditor heading={heading} userId={user.id} editor={editor} close={() => openEditor()}
                onSaved={() => {
                    if (editor.mode !== "edit") {
                        setSelectedId(undefined);
                        reset();
                    }
                    openEditor();
                    notify(text.saved);
                    void refresh();
                }} />
        );
    }

    return (
        <section className="admin-monsters" ref={top}>
            {createPortal(<>
                <h1>{account.sections.monsters}</h1>
                <button className="maze-button maze-button--primary monster-create" type="button"
                    disabled={change.isPending} aria-label={text.create} title={text.create}
                    onClick={() => openEditor({ mode: "create" })}>
                    <Icon name="plus" /><span>{text.create}</span>
                </button>
            </>, heading)}
            <div className="admin-toolbar monster-toolbar">
                <Search label={text.search} value={search} onChange={setSearch} maxLength={300} />
                <Select label={text.fields.kind} value={filter.kind} options={kinds} onChange={kind => update({ kind })} />
                <Select label={text.fields.intelligence} value={filter.intelligence}
                    options={brains} onChange={intelligence => update({ intelligence })} />
                <div className="monster-tools">
                    <button className="maze-button maze-button--icon" type="button" aria-label={items.archiveTitle}
                        title={filter.archived ? text.closeArchive : items.archiveTitle} aria-pressed={filter.archived}
                        onClick={() => update({ archived: !filter.archived })}><Icon name="archive" /></button>
                    {(filtered || filter.sort) && (
                        <button className="maze-button maze-button--icon" type="button" aria-label={items.reset}
                            title={items.reset} onClick={reset}><Icon name="clear" /></button>
                    )}
                </div>
                <Pagination page={filter.page} size={filter.size} total={query.data?.count} onChange={changePage} />
            </div>
            {query.error && !searching && (
                <div className="maze-error" role="alert">
                    {query.error.message}
                    <button className="maze-button" type="button" disabled={query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>
                </div>
            )}
            {query.isPending || searching ? <div className="admin-panel monster-empty" role="status">{common.loading}</div>
                : query.data && (query.data.results.length > 0 ? (
                    <MonsterList userId={user.id} monsters={query.data.results} filter={filter}
                        selectedId={selectedId} onSelect={setSelectedId}
                        onSort={sort => update({ sort, descending: filter.sort === sort && !filter.descending })}
                        busy={change.isPending} onEdit={openEditor} onAction={change.mutate} />
                ) : (
                    <div className="admin-panel monster-empty">
                        <span className="account-icon account-icon--monster" aria-hidden="true" />
                        <h2>{empty}</h2>
                        {filtered ? <button type="button" className="maze-button" onClick={reset}>{items.reset}</button>
                            : !filter.archived && <button type="button" className="maze-button" disabled={change.isPending}
                                onClick={() => openEditor({ mode: "create" })}><Icon name="plus" />{text.first}</button>}
                    </div>
                ))}
        </section>
    );
}
