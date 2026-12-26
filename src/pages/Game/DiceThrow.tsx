import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EnemyHearts } from "./Adventure";
import text from "@/i18n/ru/game.json";
import { faceValues, projectDie } from "./d20";
import { effectText, type Roll } from "./model";
import "./DiceThrow.css";

function Die({ roll }: { roll: Roll }) {
    const [time, setTime] = useState(() => typeof matchMedia === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0);
    const values = useMemo(() => faceValues(roll.face), [roll.face]);
    const hue = roll.face === 20 ? 44 : roll.side === "HERO" ? 90 : roll.side === "COMPANION" ? 172 : 17;
    useEffect(() => {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const start = performance.now();
        let frame: number;
        function advance(now: number) {
            const t = Math.max(0, Math.min(1, (now - start) / 715));
            setTime(t);
            if (t < 1) frame = requestAnimationFrame(advance);
        }
        frame = requestAnimationFrame(advance);
        return () => cancelAnimationFrame(frame);
    }, []);
    return <svg viewBox="-2 -2 4 4" aria-hidden="true">
        {projectDie(time).map(({ index: face, points, light, matrix }) =>
            <g key={face}>
                <polygon points={points} fill={`hsl(${hue} 40% ${light}%)`} stroke="#302a21" strokeWidth=".038" />
                <text transform={`matrix(${matrix.join(" ")})`} y=".18" textAnchor="middle"
                    fill="#1e201a" fontSize=".68" fontWeight="800">{values[face]}</text>
            </g>)}
    </svg>;
}

type Props = { rolls: Roll[]; victory: boolean; onDone: () => void; defenseResult?: number };

export default function DiceThrow({ rolls, victory, onDone, defenseResult }: Props) {
    const ref = useRef<HTMLDialogElement>(null);
    const [index, setIndex] = useState(0);
    useLayoutEffect(() => {
        const dialog = ref.current!;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    const roll = rolls[index];
    const last = index === rolls.length - 1;
    const label = roll.side === "HERO" ? text.yourRoll : roll.side === "COMPANION" ? text.companionRoll : text.enemyRoll;
    const result = roll.damage || roll.reduced || roll.absorbed
        ? effectText(roll.damage, "DAMAGE") : roll.dodged ? text.avoided : text.miss;
    const dialog = <dialog className="game-dice" ref={ref} aria-label={label}
        onCancel={e => e.preventDefault()}>
        <button type="button" className="game-dice__advance" onClick={e => {
            if (e.detail > 1) return;
            if (last) onDone();
            else setIndex(index + 1);
        }}>
            <span className="game-dice__sequence" aria-live="polite">
                <span>{label}{rolls.length > 1 && <small> {index + 1} / {rolls.length}</small>}</span>
                <span className="game-die" key={index}><Die roll={roll} /></span>
                <span className="game-die__label" key={"result-" + index}>
                    <strong>{roll.face === 20 && <>{text.critical} · </>}{result}</strong>
                    {!!roll.reduced && <span>{text.reduced.replace("{value}", String(roll.reduced))}</span>}
                    {!!roll.absorbed && <span>{text.absorbed.replace("{value}", String(roll.absorbed))}</span>}
                    {defenseResult != null && roll.side === "MONSTER" && <span>
                        {defenseResult ? text.defendSuccess.replace("{value}", String(defenseResult)) : text.defendFailed}
                    </span>}
                    <span>d20 · {roll.face}{roll.face !== 1 && roll.face !== 20 &&
                        <> {roll.bonus < 0 ? "−" : "+"} {Math.abs(roll.bonus)} {text.versus} {roll.target}</>}</span>
                    {victory && last && <span className="game-die__victory"><EnemyHearts count={0} /> {text.victory}</span>}
                </span>
            </span>
            <span className="game-dice__next">{last ? text.closeRoll : text.nextRoll} →</span>
        </button>
    </dialog>;
    return typeof document === "undefined" ? dialog : createPortal(dialog, document.body);
}
