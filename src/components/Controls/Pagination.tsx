import { common } from "@/i18n";
import { pageCount, pageSizes } from "@/pagination";
import Icon from "./Icon";
import Select from "./Select";

type Props = {
    page: number;
    size: number;
    total?: number;
    onChange: (page: number, size: number) => void;
};

const sizes = pageSizes.map(value => ({ value, label: common.rowsPerPage.replace("{count}", String(value)) }));

export default function Pagination({ page, size, total, onChange }: Props) {
    const last = total === undefined ? undefined : pageCount(total, size);
    return (
        <nav className="requests__pages" aria-label={common.pagination}>
            {total !== undefined && <span className="maze-total">{common.total} {total}</span>}
            <Select label={common.pageSize} value={size} options={sizes} onChange={next => onChange(1, next)} />
            <div className="maze-page-controls">
                <button className="maze-button maze-button--icon" type="button" aria-label={common.previous}
                    disabled={page <= 1} onClick={() => onChange(page - 1, size)}>
                    <Icon name="chevron" />
                </button>
                <span aria-live="polite" className="maze-page">{page} / {last ?? "…"}</span>
                <button className="maze-button maze-button--icon" type="button" aria-label={common.next}
                    disabled={last === undefined || page >= last} onClick={() => onChange(page + 1, size)}>
                    <Icon name="chevron" />
                </button>
            </div>
        </nav>
    );
}
