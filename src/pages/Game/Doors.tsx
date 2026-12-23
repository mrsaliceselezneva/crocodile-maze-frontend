import { doorSymbols, type DoorSymbol } from "@/components/doorSymbols";
import text from "@/i18n/ru/doors.json";
import type { Run } from "./model";
import "./Doors.css";

type Locks = NonNullable<Run["locks"]>;

function Emblem({ symbol }: { symbol: DoorSymbol }) {
    const mark = doorSymbols[symbol];
    return <g>
        <circle cx="12" cy="12" r="13.5" stroke={mark.color} strokeWidth="1.5" fill="#141b1a" />
        <path d={mark.path} fill={mark.color} />
    </g>;
}

export function Door({ door }: { door: Locks["doors"][number] }) {
    return <svg className="door-gate" viewBox="0 0 48 52" aria-hidden="true">
        <path d="M4 50V22a20 20 0 0 1 40 0v28Z" fill="#171c19" stroke="#95866c" strokeWidth="3" />
        <path d="M5 22h5m2-13 3 4m9-10v5m12 1-3 4m10 9h-5M4 38h4m32 0h4"
            stroke="#d3c6a9" strokeWidth="3" />
        {door.locked ? <>
            <path d="M8 49V23a16 16 0 0 1 32 0v26Z" fill="#694229" stroke="#bd8653" strokeWidth="2" />
            <path d="M15 11v38m9-41v41m9-38v38M8 40h32" stroke="#251711" strokeWidth="2" />
            <path d="M10 40h4m20 0h4" stroke="#eec388" strokeWidth="3" />
        </> : <path d="M7 49V20l6-9v30l-6 8Zm34 0V20l-6-9v30l6 8Z" fill="#8b6742" />}
        <g transform="translate(12 12)"><Emblem symbol={door.symbol} /></g>
        {!door.locked && <path d="m18 42 4 4 8-8" stroke="#bce391" strokeWidth="3" fill="none" />}
    </svg>;
}

export function Keyring({ locks }: { locks: Locks }) {
    if (!locks.keys.length) return null;
    return <div className="door-keyring" role="status">
        <span>{locks.found ? text.found : text.keys}</span>
        {locks.keys.map(symbol => <svg key={symbol} viewBox="0 0 58 34" role="img"
            data-found={locks.found === symbol || undefined}
            aria-label={text.key + " · " + text.symbols[symbol]}>
            <path d="M23 14h33v13h-6v-6h-5v4h-5v-5H23Z" fill="#caa665" stroke="#f9d895" strokeWidth="1.5" />
            <circle cx="17" cy="17" r="16" stroke="#ebcc91" fill="#795435" />
            <g transform="translate(5 5)"><Emblem symbol={symbol} /></g>
        </svg>)}
    </div>;
}
