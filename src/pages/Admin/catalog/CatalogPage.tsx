import type { ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import { common, items, monsters } from "@/i18n";
import type { useAdminList } from "../useAdminList";
import type { Filters as ItemFilter } from "../items/model";
import type { Filters as MonsterFilter } from "../monsters/model";
import type { CatalogResource } from "./requests";
import "./CatalogPage.css";

type Props<F extends ItemFilter | MonsterFilter, Row> = {
    resource: CatalogResource;
    list: ReturnType<typeof useAdminList<F, Row>>;
    filters: ReactNode;
    filtered: boolean;
    busy: boolean;
    onAdd: () => void;
    onToggleArchive: () => void;
    children: (rows: Row[]) => ReactNode;
};

export default function CatalogPage<F extends ItemFilter | MonsterFilter, Row>({
    resource, list, filters, filtered, busy, onAdd, onToggleArchive, children,
}: Props<F, Row>) {
    const { top, query, filter, search, setSearch, searching, reset, changePage } = list;
    const text = resource === "items" ? items : monsters;
    const data = query.data;
    const empty = filtered ? text.notFound : filter.archived ? text.archiveEmpty : text.empty;
    const canReset = filtered || ("sort" in filter && filter.sort);

    return (
        <section className="admin-items" ref={top}>
            <div className="admin-toolbar item-toolbar">
                <button className="maze-button maze-button--primary item-create" type="button" disabled={busy}
                    onClick={onAdd}><Icon name="plus" />{items.create}</button>
                {filters}
                <Search label={items.search} value={search} onChange={setSearch} maxLength={300} />
                <div className="item-navigation">
                    <div className="item-tools">
                        <button className="maze-button maze-button--icon item-archive" type="button"
                            title={filter.archived ? text.closeArchive : items.archiveTitle} aria-label={items.archiveTitle}
                            aria-pressed={!!filter.archived} onClick={onToggleArchive}>
                            <Icon name="archive" />
                        </button>
                        {canReset && (
                            <button className="maze-button maze-button--icon" type="button"
                                aria-label={items.reset} title={items.reset} onClick={reset}><Icon name="clear" /></button>
                        )}
                    </div>
                    <Pagination page={filter.page} size={filter.size} total={data?.count} onChange={changePage} />
                </div>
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
            {!searching && data && (data.results.length > 0
                ? <div className="item-grid">{children(data.results)}</div>
                : <div className="admin-panel item-empty">{empty}</div>)}
        </section>
    );
}
