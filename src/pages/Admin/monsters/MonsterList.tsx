import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Intelligence from "@/components/MonsterCard/Intelligence";
import MonsterArt from "@/components/MonsterCard/MonsterArt";
import MonsterCard from "@/components/MonsterCard/MonsterCard";
import { monsters as text } from "@/i18n";
import CatalogActions from "../catalog/CatalogActions";
import type { CatalogChange } from "../catalog/useCatalogChange";
import { useStoredImage } from "../catalog/useCatalogImage";
import type { Editor, Filters, Monster } from "./model";

type Column = keyof typeof text.columns;
type Props = {
    userId: number;
    monsters: Monster[];
    filter: Filters;
    selectedId?: number;
    onSelect: (id: number) => void;
    onSort: (column: Column) => void;
    onEdit: (editor: Editor) => void;
    onAction: (action: CatalogChange) => void;
    busy: boolean;
};

function Thumbnail({ userId, monster }: { userId: number; monster: Monster }) {
    const image = useStoredImage("monsters", userId, monster);
    return <MonsterArt image={image.url} kind={monster.kind} />;
}

export default function MonsterList({
    userId, monsters, filter, selectedId, onSelect, onSort, onEdit, onAction, busy,
}: Props) {
    const [open, setOpen] = useState(false);
    const selected = monsters.find(monster => monster.id === selectedId) ?? monsters[0];
    const image = useStoredImage("monsters", userId, selected);
    const actions = (
        <>
            {!selected.is_archived && !selected.is_active && (
                <button type="button" className="maze-button" disabled={busy}
                    onClick={() => onAction({ item: selected, action: "activate" })}>{text.activate}</button>
            )}
            <CatalogActions monster item={selected} busy={busy} onEdit={mode => onEdit({ mode, monster: selected })}
                onAction={action => { setOpen(false); onAction(action); }} />
        </>
    );

    return (
        <div className="monster-layout">
            <div className="admin-panel monster-table">
                <table>
                    <thead>
                        <tr>
                            {(Object.keys(text.columns) as Column[]).map(column => (
                                <th key={column} scope="col"
                                    aria-sort={column === filter.sort ? filter.descending ? "descending" : "ascending" : undefined}>
                                    <button type="button" onClick={() => onSort(column)}>
                                        {text.columns[column]}{column === filter.sort && <Icon name="chevron" />}
                                    </button>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {monsters.map(monster => (
                            <tr key={monster.id} data-selected={selected.id === monster.id}>
                                <td>
                                    <button type="button" aria-pressed={selected.id === monster.id} disabled={busy}
                                        onClick={() => {
                                            onSelect(monster.id);
                                            if (window.matchMedia("(max-width: 1024px)").matches) setOpen(true);
                                        }}>
                                        <Thumbnail userId={userId} monster={monster} />
                                        <span>{monster.name}
                                            {monster.kind === "MIMIC" && <small>{text.kinds.MIMIC}</small>}
                                            {!monster.is_active && !monster.is_archived && <small>{text.inactive}</small>}
                                        </span>
                                    </button>
                                </td>
                                <td><Intelligence value={monster.intelligence} accessible /></td>
                                <td>{monster.health}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <aside className="monster-selection" aria-live="polite">
                <MonsterCard monster={selected} image={image.url} footer={actions} />
            </aside>
            {open && (
                <Dialog title={text.preview} className="monster-detail" onClose={() => setOpen(false)} footer={actions}>
                    <MonsterCard monster={selected} image={image.url} />
                </Dialog>
            )}
        </div>
    );
}
