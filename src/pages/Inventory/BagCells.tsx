import { useState, type ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import { common, inventory as text } from "@/i18n";
import type { Cell, Entry } from "./slots";

const pageSize = 24;

type Props = {
    count: number;
    entries?: Entry[];
    initial?: number;
    children: (slot: Cell) => ReactNode;
};

export default function BagCells({ count, entries, initial = 1, children }: Props) {
    const [selected, select] = useState(Math.ceil(initial / pageSize));
    const pages = Math.ceil(count / pageSize);
    const page = Math.min(selected, pages);
    let first = (page - 1) * pageSize + 1;
    const last = Math.min(count, page * pageSize);
    // Если первая ячейка занята второй половиной предмета, показываем его целиком.
    if (entries?.some(entry => entry.slot === `bag_${first - 1}` && entry.item.size === "LARGE")) first--;

    return <>
        {pages > 1 && <nav className="bag-pages maze-page-controls" aria-label={common.pagination}>
            <button type="button" className="maze-button maze-button--icon" aria-label={common.previous}
                disabled={page === 1} onClick={() => select(page - 1)}><Icon name="chevron" /></button>
            <input key={page} className="maze-input" type="number" min={1} max={pages} defaultValue={page}
                aria-label={text.bagPage} onKeyDown={event => {
                    if (event.key === "Enter") event.currentTarget.blur();
                }} onBlur={({ currentTarget: input }) => {
                    if (input.value && input.validity.valid) select(input.valueAsNumber);
                    else input.value = String(page);
                }} />
            <span aria-live="polite">/ {pages}</span>
            <button type="button" className="maze-button maze-button--icon" aria-label={common.next}
                disabled={page === pages} onClick={() => select(page + 1)}><Icon name="chevron" /></button>
        </nav>}
        {Array.from({ length: last - first + 1 }, (_, index) => children(`bag_${first + index}`))}
    </>;
}
