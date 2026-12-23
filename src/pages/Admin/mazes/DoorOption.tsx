import { useId } from "react";
import { doorSymbols } from "@/components/doorSymbols";
import text from "@/i18n/ru/doors.json";
import { coordinates, type MazeGrid } from "./model";
import "./DoorOption.css";

type Props = { enabled: boolean; change: (enabled: boolean) => void };

export function DoorOption({ enabled, change }: Props) {
    const hint = useId();
    return <div className="door-option">
        <label><input type="checkbox" checked={enabled} aria-describedby={hint}
            onChange={event => change(event.target.checked)} />{text.label}</label>
        <small id={hint}>{text.hint}</small>
    </div>;
}

export function DoorList({ grid }: { grid: MazeGrid }) {
    if (!grid.doors_enabled || !grid.doors?.length) return null;
    return <ul className="door-list">
        {grid.doors.map(({ symbol, a, b, key }) => <li key={symbol}>
            <strong style={{ color: doorSymbols[symbol].color }}>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={doorSymbols[symbol].path} /></svg>
                {text.symbols[symbol]}
            </strong>
            <span>{text.key} {coordinates(key, grid.width)}</span>
            <span>{text.door} {coordinates(a, grid.width)} ↔ {coordinates(b, grid.width)}</span>
        </li>)}
    </ul>;
}
