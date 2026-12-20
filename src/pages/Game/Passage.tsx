import { useEffect, useRef, useState } from "react";
import deadEnd from "@/assets/maze/dead-end.png";
import left from "@/assets/maze/left.png";
import straight from "@/assets/maze/straight.png";
import right from "@/assets/maze/right.png";
import across from "@/assets/maze/left-right.png";
import leftUp from "@/assets/maze/left-straight.png";
import rightUp from "@/assets/maze/straight-right.png";
import crossroads from "@/assets/maze/left-straight-right.png";
import entrance from "@/assets/maze/entrance.png";
import Icon from "@/components/Controls/Icon";
import { mazes } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { directions, keys, passageIndex, swipe, type Direction, type Run } from "./model";

const artwork = [deadEnd, left, straight, leftUp, right, across, rightUp, crossroads];
const symbols = {
    START: "start", FINISH: "finish", MERCHANT: "merchant", MONSTER: "beast",
    CHEST: "treasure", CAMP: "camp", EMPTY: "forward",
} as const;
type Gesture = { id: number; x: number; y: number; revision: number };

export default function Passage({ run, busy, onMove }: {
    run: Run; busy: boolean; onMove: (direction: Direction) => void;
}) {
    const gesture = useRef<Gesture | null>(null);
    const [blocked, setBlocked] = useState(false);
    const [tilt, setTilt] = useState<Direction>();
    const card = useRef<HTMLDivElement>(null);
    const ended = !!run.finished_at || run.closed;
    const enabled = !ended && !busy && run.steps > 0;
    const exits = run.directions;
    const src = run.finished_at ? entrance : artwork[passageIndex(exits)];
    const cell = run.cell === "EMPTY" ? text.corridor : mazes.types[run.cell];

    function attempt(direction: Direction) {
        if (!enabled) return;
        if (!exits.includes(direction)) {
            setBlocked(true);
            return;
        }
        setBlocked(false);
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const offset = { UP: "0,-12%", DOWN: "0,12%", LEFT: "-14%,0", RIGHT: "14%,0" };
            card.current?.animate([{ transform: "none" },
                { transform: `translate(${offset[direction]})`, opacity: .35 }, { transform: "none" }],
            { duration: 260, easing: "ease-out" });
        }
        onMove(direction);
    }

    useEffect(() => {
        if (!blocked) return;
        const timer = window.setTimeout(() => setBlocked(false), 600);
        return () => window.clearTimeout(timer);
    }, [blocked]);

    useEffect(() => {
        function keydown(event: KeyboardEvent) {
            if (event.defaultPrevented || event.metaKey || event.altKey || event.ctrlKey || event.repeat
                || !enabled || !Object.prototype.hasOwnProperty.call(keys, event.key) || card.current?.closest("[inert]")
                || document.querySelector('[role="dialog"]:not([hidden]), dialog[open], [role="menu"]:not([hidden]), .game-wallet details[open]')
                || (event.target instanceof HTMLElement && event.target.closest("input,textarea,select,[contenteditable]"))) return;
            event.preventDefault();
            attempt(keys[event.key]);
        }
        window.addEventListener("keydown", keydown);
        return () => window.removeEventListener("keydown", keydown);
    });

    return (
        <div className="passage">
            <div className="maze-deck passage__card" ref={card} data-tilt={enabled ? tilt : undefined}
                data-blocked={blocked} data-active={enabled} aria-busy={busy}
                onPointerDown={event => {
                    if (!enabled || !event.isPrimary || event.button !== 0) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, revision: run.revision };
                }}
                onPointerMove={event => {
                    const start = gesture.current;
                    if (start?.id === event.pointerId) setTilt(swipe(event.clientX - start.x, event.clientY - start.y));
                }}
                onLostPointerCapture={() => { gesture.current = null; setTilt(undefined); }}
                onPointerUp={event => {
                    const start = gesture.current;
                    if (!start || start.id !== event.pointerId || start.revision !== run.revision) return;
                    const direction = swipe(event.clientX - start.x, event.clientY - start.y);
                    if (direction) attempt(direction);
                }}>
                <img className="maze-deck__art" src={src} draggable={false} alt={cell} />
                <span className="passage__label" data-cell={run.cell} aria-live="polite">
                    <Icon name={symbols[run.cell]} />{cell}
                </span>
                {blocked && <span className="passage__warning" role="status">{text.blocked}</span>}
            </div>
            {!ended && <>
                <div className="passage__arrows">
                    {directions.map(dir => {
                        const open = exits.includes(dir);
                        return <button type="button" className="maze-button" key={dir} data-direction={dir}
                            title={open ? text.directions[dir] : text.blocked}
                            aria-label={text.directions[dir]} disabled={!enabled || !open}
                            onMouseEnter={() => open && setTilt(dir)} onMouseLeave={() => setTilt(undefined)}
                            onClick={() => attempt(dir)}><Icon name="forward" /></button>;
                    })}
                </div>
                <p className="game-note">{run.steps ? text.swipe : text.noSteps}</p>
            </>}
        </div>
    );
}
