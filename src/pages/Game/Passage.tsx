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
import merchant from "@/assets/maze/merchant.png";
import campfire from "@/assets/maze/campfire.png";
import chest from "@/assets/maze/chest.png";
import AdventureArt from "@/components/AdventureArt";
import Icon from "@/components/Controls/Icon";
import TorchArt from "@/components/TorchArt/TorchArt";
import { mazes } from "@/i18n";
import text from "@/i18n/ru/game.json";
import MiniMap from "./MiniMap";
import { directions, keys, mapDirection, passageIndex, squadBlocksMove, squadSteps, swipe, type Direction, type Run } from "./model";

const artwork = [deadEnd, left, straight, leftUp, right, across, rightUp, crossroads];
const overlays = { merchant, campfire, chest };
type Gesture = { id: number; x: number; y: number; revision: number };

function overlayFor(run: Run) {
    if (run.finished_at || run.closed) return;
    switch (run.cell) {
        case "MERCHANT": return "merchant";
        case "CAMP": return "campfire";
        case "CHEST": return run.can_open ? "chest" : undefined;
    }
}

function visibleExits(run: Run) {
    // Если движение временно запрещено, рисуем проходы по маске посещённой клетки.
    if (run.camp_pending || run.movement_locked_until || (!run.directions.length && squadSteps(run.squad) === 0)) {
        const mask = run.visited_exits[run.visited.indexOf(run.position)] ?? 0;
        const bits = { UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8 };
        return directions.filter(dir => mask & bits[mapDirection(dir, run.facing)]);
    }
    return directions.filter(dir => run.directions.includes(mapDirection(dir, run.facing)));
}

export function MovementLock() {
    return <p className="game-note game-movement-lock" role="status"><Icon name="lock" /> {text.movementLocked}</p>;
}

export function PassageArt({ run, exits = visibleExits(run) }: { run: Run; exits?: Direction[] }) {
    const src = run.finished_at ? entrance : artwork[passageIndex(exits)];
    const cell = run.cell === "EMPTY" ? text.corridor : mazes.types[run.cell];
    const overlay = overlayFor(run);
    return <>
        <TorchArt className="maze-deck__art" src={src} alt={cell} />
        {run.camping ? <AdventureArt className="passage__tent" tile="tent" /> : overlay && <TorchArt className={`maze-deck__art passage__overlay passage__overlay--${overlay}`}
            src={overlays[overlay]} />}
    </>;
}

export default function Passage({ run, busy, onMove }: {
    run: Run; busy: boolean; onMove: (direction: Direction) => void;
}) {
    const gesture = useRef<Gesture | null>(null);
    const [blocked, setBlocked] = useState(false);
    const [tilt, setTilt] = useState<Direction>();
    const card = useRef<HTMLDivElement>(null);
    const ended = !!run.finished_at || run.closed;
    const enabled = !ended && !busy && !run.movement_locked_until && !squadBlocksMove(run.squad) && run.steps > 0;
    const exits = visibleExits(run);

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
        onMove(mapDirection(direction, run.facing));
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
                || document.querySelector('[role="dialog"]:not([hidden]), dialog[open], [role="menu"]:not([hidden])')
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
                <PassageArt run={run} exits={exits} />
                {blocked && <span className="passage__warning" role="status">{text.blocked}</span>}
            </div>
            {!ended && run.memory?.length > 0 && <MiniMap run={run} />}
            {!ended && exits.map(dir =>
                <button type="button" className="passage__arrow" key={dir} data-direction={dir}
                    data-proposed={run.squad?.proposal?.direction === mapDirection(dir, run.facing) || undefined}
                    aria-label={text.directions[dir]} disabled={!enabled}
                    onMouseEnter={() => setTilt(dir)} onMouseLeave={() => setTilt(undefined)}
                    onClick={() => attempt(dir)} />
            )}
            {!ended && (run.movement_locked_until ? <MovementLock /> :
                !run.steps && <p className="game-note" role="status">{text.noSteps}</p>)}
        </div>
    );
}
