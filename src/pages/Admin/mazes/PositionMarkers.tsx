import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import text from "@/i18n/ru/groups.json";
import { fullName } from "../groups/model";
import type { Player } from "../groups/positions";
import { screenRow, type Size, type WindowRect } from "./geometry";

export type Tracking = { cells: Map<number, Player[]>; target?: Player; cell?: number; follow: boolean };

export default function PositionMarkers({ tracking, grid, view, gutter, hover, objects }: {
    tracking: Tracking; grid: Size; view: WindowRect; gutter: number; hover?: number; objects: ReadonlyMap<number, unknown>;
}) {
    const { left, top, scale, rows, cols } = view;
    const active = tracking.target?.position ?? tracking.cell;
    const labelIndex = hover !== undefined && tracking.cells.has(hover) ? hover : active;
    const markers = [];
    for (const [index, here] of tracking.cells) {
        const x = index % grid.width - left, y = screenRow(index, grid) - top;
        if (x + 1 <= 0 || y + 1 <= 0 || x >= cols || y >= rows) continue;
        const corner = objects.has(index) && scale >= 27;
        const size = Math.max(5, Math.min(42, scale * (corner ? .45 : .65)));
        const stacked = here.length > 1;
        const anchor = (x + (corner ? .73 : .5)) * scale;
        const center = (y + (corner ? .27 : .5)) * scale;
        const names = here.slice(0, 3).map(fullName).join(", ") + (here.length > 3 ? " +" + (here.length - 3) : "");
        const watching = tracking.target?.position === index ? tracking.target : null;
        markers.push(<span key={index} data-position={index}>
            <span className="position-pin" data-active={index === active} data-stack={stacked}
                style={{ left: anchor, top: center, width: size, height: size, fontSize: Math.min(18, size * .5) }}>
                {size >= 14 && (stacked ? here.length > 99 ? "99+" : here.length : <DiceAvatar avatar={here[0].avatar} />)}
            </span>
            {labelIndex === index && <span className="position-label" style={{
                left: Math.max(0, Math.min(cols * scale - 190, anchor - 95)),
                top: center < 64 ? center + size / 2 + 5 : center - size / 2 - 5,
                transform: center < 64 ? undefined : "translateY(-100%)",
            }}>{watching ? <>{hover === index && <b>{text.selectedMarker} · </b>}{fullName(watching)}
                {stacked && hover === index && " +" + (here.length - 1)}</> : names}</span>}
        </span>);
    }
    return <div className="position-layer" aria-hidden="true" style={{ top: gutter, left: gutter }}>{markers}</div>;
}
