import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { common, mazes as text } from "@/i18n";
import { coordinates, cellIcons, setCell, type CellType, type MazeGrid, type SavedMaze } from "./model";
import { cellColors } from "./palette";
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
    const options = (monsters.data ?? []).map(m => ({ label: m.name, value: m.id, icon: <CellIcon type="MONSTER" /> }));
    const missing = cell?.type === "MONSTER" && !options.some(o => o.value === cell.monster_id);

    return (
        <>
            <h2>{text.cellType}<span aria-live="polite">{coordinates(selected, grid.width)}</span></h2>
            <div className="board-cells">
                {(Object.keys(cellIcons) as CellType[]).map(type => (
                    <button className="maze-button" type="button" key={type} aria-pressed={type === current}
                        disabled={type === "MONSTER" && !options.length}
                        onClick={() => change(setCell(grid, selected, type,
                            type === "MONSTER" ? cell?.monster_id ?? options[0].value : undefined))}>
                        <CellIcon type={type} />{text.types[type]}
                    </button>
                ))}
            </div>
            {monsters.error ? <p className="maze-error" role="alert">{monsters.error.message}
                <button className="maze-button" type="button" onClick={() => void monsters.refetch()}>{common.retry}</button>
            </p> : monsters.isPending ? null : !options.length ? <p>{text.noMonsters}</p>
                : cell?.type === "MONSTER" && <>
                    {missing && <p className="maze-error" role="alert">{text.missingMonster}</p>}
                    <Select label={text.monsterType} value={cell.monster_id}
                        options={missing ? [{ label: text.monsterType, value: cell.monster_id }, ...options] : options}
                        onChange={id => change(setCell(grid, selected, "MONSTER", id))} />
                </>}
        </>
    );
}

export function Parameters({ maze }: { maze: SavedMaze }) {
    const total = maze.monsters.reduce((n, m) => n + m.count, 0);
    const points = maze.objects.filter(c => c.type === "START" || c.type === "FINISH");
    return (
        <>
            <h2>{text.parameters}</h2>
            <dl className="board-legend">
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
