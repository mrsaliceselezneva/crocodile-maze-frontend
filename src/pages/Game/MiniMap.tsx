import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import { common } from "@/i18n";
import game from "@/i18n/ru/game.json";
import { directions, type Run } from "./model";
import "./MiniMap.css";

const text = game.map;
const offsets = [
    { bit: 1, dx: 0, dy: -1 }, { bit: 2, dx: 0, dy: 1 },
    { bit: 4, dx: -1, dy: 0 }, { bit: 8, dx: 1, dy: 0 },
];

function Diagram({ run }: { run: Run }) {
    const { memory, width, position, facing, visited, visited_exits } = run;
    const exits = new Map(visited.map((index, i) => [index, visited_exits[i]]));
    const x = (index: number) => index % width * 40;
    const y = (index: number) => -Math.floor(index / width) * 40;
    let left = x(position), right = left, top = y(position), bottom = top;
    const path: string[] = [], branches: string[] = [];
    for (const cell of memory) {
        const cx = x(cell.index), cy = y(cell.index);
        left = Math.min(left, cx);
        right = Math.max(right, cx);
        top = Math.min(top, cy);
        bottom = Math.max(bottom, cy);
        for (const { bit, dx, dy } of offsets) {
            if (!((exits.get(cell.index) ?? 0) & bit)) continue;
            // У пройденного коридора рисуем по половине с каждой стороны.
            // У развилки короткие лучи не открывают следующую клетку.
            const walked = cell.path & bit;
            const length = walked ? 20 : 15;
            (walked ? path : branches).push(`M${cx} ${cy}l${dx * length} ${dy * length}`);
        }
    }
    const span = Math.max(84, right - left + 52, bottom - top + 52);
    const angle = directions.indexOf(facing) * 90;
    return <svg viewBox={`${(right + left - span) / 2} ${(bottom + top - span) / 2} ${span} ${span}`}
        aria-hidden="true" focusable="false">
        <g fill="none" strokeLinecap="round">
            <path className="mini-map__branches" d={branches.join("")} strokeWidth="4" />
            <path className="mini-map__path" d={path.join("")} strokeWidth="7" />
        </g>
        {memory.map(({ index }) => index !== position &&
            <circle className="mini-map__room" key={index} cx={x(index)} cy={y(index)} r="5" />)}
        <g transform={`translate(${x(position)} ${y(position)}) rotate(${angle})`}>
            <circle r="9" fill="#192a22" />
            <path d="M0 -9 7 6 0 3 -7 6Z" fill="#ffda88" stroke="#fff1c6" strokeWidth="1.2" strokeLinejoin="round" />
        </g>
    </svg>;
}

export default function MiniMap({ run }: { run: Run }) {
    const [expanded, setExpanded] = useState(false);
    const capacity = Math.floor(run.hero.intellect / 10);
    const close = () => setExpanded(false);
    const count = capacity ? `${text.memory} · ${run.memory.length - 1} / ${capacity}` : text.current;
    return <>
        <button type="button" className="mini-map" aria-haspopup="dialog" aria-expanded={expanded}
            aria-label={text.open + ". " + count} title={text.open} onClick={() => setExpanded(true)}>
            <Diagram run={run} />
        </button>
        {expanded && <Dialog title={text.title} onClose={close} className="mini-map-dialog"
            footer={<button className="maze-button" type="button" onClick={close}>{common.close}</button>}>
            <div className="mini-map__diagram"><Diagram run={run} /></div>
            <div className="mini-map__legend"><span>{text.path}</span><span>{text.exits}</span></div>
            <p>{text.position}</p>
            <strong>{count}</strong>
            <p>{text.hint}</p>
        </Dialog>}
    </>;
}
