import { account, common } from "@/i18n";
import Icon from "./Icon";
import Select from "./Select";

type Props = {
    page: number;
    pages: number;
    total?: number;
    size?: number;
    onSize?: (size: number) => void;
    onPage: (page: number) => void;
};

const sizes = [10, 25, 50].map(value => ({ value, label: common.rowsPerPage.replace("{count}", String(value)) }));

export default function Pagination({ page, pages, total, size, onSize, onPage }: Props) {
    const last = Math.max(1, pages);
    const { previous, next } = account.requests;
    return (
        <nav className="requests__pages" aria-label={common.pagination}>
            {total !== undefined && <span className="maze-total">{common.total} {total}</span>}
            {onSize && size && (
                <Select label={common.pageSize} value={size} options={sizes} onChange={onSize} />
            )}
            <button className="maze-button maze-button--icon" type="button" aria-label={previous}
                disabled={page <= 1} onClick={() => onPage(page - 1)}>
                <Icon name="chevron" />
            </button>
            <span aria-live="polite" className="maze-page">{page} / {last}</span>
            <button className="maze-button maze-button--icon" type="button" aria-label={next}
                disabled={page >= last} onClick={() => onPage(page + 1)}>
                <Icon name="chevron" />
            </button>
        </nav>
    );
}
