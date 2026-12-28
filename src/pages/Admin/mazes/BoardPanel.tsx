import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { account, admin, common, mazes as text, monsters as monsterText } from "@/i18n";
import { creatorName } from "../person";
import AddObjects from "./AddObjects";
import MazeMonsterCard from "./MazeMonsterCard";
import NoMimics from "./NoMimics";
import { DoorList, DoorOption } from "./DoorOption";
import {
    bindChests, coordinates, cellIcons, isEncounter, monsterForCell, setCell, unboundChest, type CellType, type Encounter,
    type MazeGrid, type SavedMaze,
} from "./model";
import { cellColors } from "./palette";
import { inspectMonster } from "./requests";
import { useMazeMonsters } from "./useMazeMonsters";
import "./BoardPanel.css";

type Props = {
    userId: number;
    grid: MazeGrid;
    selected: number;
    change: (grid: MazeGrid) => void;
};

function CellIcon({ type }: { type: CellType }) {
    return <span className="board-symbol" style={{ color: cellColors[type] }}><Icon name={cellIcons[type]} /></span>;
}

export function CellPanel({ userId, grid, selected, change }: Props) {
    const cell = grid.objects.find(c => c.index === selected);
    const current = cell?.type ?? "EMPTY";
    const monsters = useMazeMonsters(userId);
    const [adding, setAdding] = useState(false);
    const [picker, setPicker] = useState<"cell" | "unbound">();
    const catalog = monsters.data ?? [];
    const monster = monsterForCell(cell, catalog);
    const options = catalog.filter(m => m.kind === "MONSTER")
        .map(m => ({ label: m.name, value: m.id,
            icon: m.intelligence === "BOSS" ? <Icon name="crown" /> : <CellIcon type="MONSTER" /> }));
    const mimics = catalog.filter(m => m.kind === "MIMIC");
    const unbound = grid.objects.filter(unboundChest).length;

    function choose(type: CellType) {
        // До явного выбора мимика не меняем клетку и не добавляем запись в историю.
        if (type === "CHEST") return setPicker("cell");
        if (type === "MONSTER") {
            if (cell?.type !== "MONSTER" && options.length) change(setCell(grid, selected, type, options[0].value));
        } else change(setCell(grid, selected, type));
    }

    function placeMimic(id: number) {
        change(picker === "unbound" ? bindChests(grid, id) : setCell(grid, selected, "CHEST", id));
        setPicker(undefined);
    }

    return (
        <>
            <button className="maze-button board-add-objects" type="button" aria-haspopup="dialog"
                onClick={() => setAdding(true)}><Icon name="wand" />{text.addObjects}</button>
            {adding && <AddObjects userId={userId} grid={grid} change={change} onClose={() => setAdding(false)} />}
            <DoorOption enabled={!!grid.doors_enabled} change={enabled => change({ ...grid, doors_enabled: enabled })} />
            <DoorList grid={grid} />
            <h2>{text.cellType}<span aria-live="polite">{coordinates(selected, grid.width)}</span></h2>
            <div className="board-cells">
                {(Object.keys(cellIcons) as CellType[]).map(type => (
                    <button className="maze-button" type="button" key={type} aria-pressed={type === current}
                        aria-haspopup={type === "CHEST" ? "dialog" : undefined}
                        disabled={type === "MONSTER" && !options.length} onClick={() => choose(type)}>
                        <CellIcon type={type} />{text.types[type]}
                    </button>
                ))}
            </div>
            {monsters.error ? <p className="maze-error" role="alert">{monsters.error.message}
                <button className="maze-button" type="button" onClick={() => void monsters.refetch()}>{common.retry}</button>
            </p> : monsters.isPending ? null : isEncounter(cell) ? (
                <div className="board-encounter" aria-live="polite">
                    {cell.type === "CHEST" ? <div className="board-mimic">
                        {cell.monster_id && !monster && <p className="maze-error" role="alert">{text.missingMimic}</p>}
                        <button className="maze-button" type="button" aria-haspopup="dialog"
                            aria-label={monster ? text.mimic + " · " + monster.name : text.chooseMimic}
                            onClick={() => setPicker("cell")}>
                            <CellIcon type="CHEST" />
                            <span>{monster?.name ?? text.chooseMimic}</span><Icon name="edit" />
                        </button>
                    </div> : <>
                        {!monster && <p className="maze-error" role="alert">{text.missingMonster}</p>}
                        <Select label={text.monsterType} value={cell.monster_id} disabled={!options.length}
                            options={monster ? options : [{ label: text.monsterType, value: cell.monster_id }, ...options]}
                            onChange={id => change(setCell(grid, selected, "MONSTER", id))} />
                    </>}
                    {monster && <MazeMonsterCard key={monster.id} userId={userId} monster={monster} />}
                </div>
            ) : !options.length && <p>{text.noMonsters}</p>}
            {unbound > 0 && (
                <div className="board-mimic board-mimic--legacy">
                    <span>{text.withoutMimic} · {unbound}</span>
                    <button className="maze-button" type="button" aria-haspopup="dialog" onClick={() => setPicker("unbound")}>
                        <CellIcon type="CHEST" />{text.bindChests}
                    </button>
                </div>
            )}
            {picker && (
                <Dialog title={text.chooseMimic} className="maze-mimics" onClose={() => setPicker(undefined)}
                    footer={<button className="maze-button" type="button" onClick={() => setPicker(undefined)}>
                        {account.requests.cancel}
                    </button>}>
                    {picker === "unbound" && <p>{text.bindHint.replace("{count}", String(unbound))}</p>}
                    {monsters.isPending ? <p role="status">{common.loading}</p>
                        : monsters.error || !mimics.length ? <>
                            {monsters.error ? <p role="alert">{monsters.error.message}</p> : <NoMimics />}
                            <button className="maze-button" type="button" disabled={monsters.isFetching}
                                onClick={() => void monsters.refetch()}><Icon name="refresh" />{text.refreshMonsters}</button>
                        </> : mimics.map(m => (
                            <button key={m.id} type="button" className="maze-button"
                                aria-pressed={picker === "cell" && m.id === monster?.id} onClick={() => placeMimic(m.id)}>
                                <CellIcon type="CHEST" />
                                <span>{m.name}<small>{m.drop_item_available
                                    ? `${m.drop_item_name} · ${monsterText.mimicChance} ${m.drop_chance}%`
                                    : text.dropUnavailable}</small></span>
                                {picker === "cell" && m.id === monster?.id && <Icon name="check" />}
                            </button>
                        ))}
                </Dialog>
            )}
        </>
    );
}

export function Inspection({ cell, width, userId, close }: {
    cell: Encounter; width: number; userId: number; close: () => void;
}) {
    const client = useQueryClient();
    const query = useQuery({
        queryKey: ["admin-monsters", userId, "inspection", cell.type, cell.monster_id],
        queryFn: ({ signal }) => inspectMonster(client, userId, cell, signal),
        enabled: !!cell.monster_id,
        staleTime: 30_000,
        retry: false,
        networkMode: "always",
    });
    const monster = query.data;
    return (
        <div className="board-inspection" aria-live="polite">
            <div className="board-inspection__header">
                <h2>{text.types[cell.type]}<span>{coordinates(cell.index, width)}</span></h2>
                <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                    aria-label={common.close} title={common.close} onClick={close}><Icon name="close" /></button>
            </div>
            {!cell.monster_id ? <p>{text.withoutMimic}</p>
                : query.error ? <p className="maze-error" role="alert">{query.error.message}{" "}
                    <button className="maze-button" type="button" disabled={query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>
                </p> : !monster ? <p role="status">{common.loading}</p> : <>
                    <h3><CellIcon type={cell.type} />{monster.name}</h3>
                    <MazeMonsterCard key={monster.id} userId={userId} monster={monster} />
                    {!monster.is_active && <p>{monsterText.inactive}</p>}
                    {monster.description && <p>{monster.description}</p>}
                </>}
        </div>
    );
}

export function Parameters({ maze }: { maze: SavedMaze }) {
    const total = maze.monsters.reduce((n, m) => n + m.count, 0);
    const unbound = maze.chests - maze.mimics.reduce((n, m) => n + m.count, 0);
    const points = maze.objects.filter(c => c.type === "START" || c.type === "FINISH");
    return (
        <>
            <h2>{text.parameters}</h2>
            <DoorList grid={maze} />
            <dl className="board-legend">
                <div className="board-creator"><dt>{admin.creator}</dt><dd>{creatorName(maze.creator)}</dd></div>
                <div className="board-full-size"><dt>{text.fieldSize}</dt><dd>{maze.width} × {maze.height}</dd></div>
                <div><dt>{text.generation}</dt><dd>{text.modes[maze.generation]}</dd></div>
                {maze.min_path !== null && <div><dt>{text.minPath}</dt><dd>{maze.min_path}</dd></div>}
                <div><dt>{text.path}</dt><dd>{maze.path_length ?? "—"}</dd></div>
                <div className="board-count board-break"><dt><CellIcon type="MONSTER" />{text.monsters}</dt>
                    <dd style={{ color: cellColors.MONSTER }}>{total}</dd></div>
                {maze.monsters.map(m => (
                    <div className="board-kind" key={m.monster_id}><dt>{m.name}</dt><dd>{m.count}</dd></div>
                ))}
                <div className="board-count board-break"><dt><CellIcon type="CHEST" />{text.chests}</dt>
                    <dd style={{ color: cellColors.CHEST }}>{maze.chests}</dd></div>
                {maze.mimics.map(m => (
                    <div className="board-kind" key={m.monster_id}><dt>{m.name}</dt><dd>{m.count}</dd></div>
                ))}
                {unbound > 0 && <div className="board-kind"><dt>{text.withoutMimic}</dt><dd>{unbound}</dd></div>}
                <div className="board-count"><dt><CellIcon type="CAMP" />{text.camps}</dt>
                    <dd style={{ color: cellColors.CAMP }}>{maze.camps}</dd></div>
                <div className="board-count"><dt><CellIcon type="MERCHANT" />{text.merchants}</dt>
                    <dd style={{ color: cellColors.MERCHANT }}>{maze.merchants}</dd></div>
                {(["START", "FINISH"] as const).map(type => {
                    const point = points.find(c => c.type === type);
                    return point && <div key={type} className={type === "START" ? "board-break" : ""}>
                        <dt><CellIcon type={type} />{text.types[type]}</dt><dd>{coordinates(point.index, maze.width)}</dd>
                    </div>;
                })}
            </dl>
        </>
    );
}
