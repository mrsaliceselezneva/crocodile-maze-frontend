import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { items } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { faceValues, projectDie } from "./d20";
import { effectText, type Roll } from "./model";
import "./DiceThrow.css";

function Die({ roll, index }: { roll: Roll; index: number }) {
    const [time, setTime] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0);
    const values = useMemo(() => faceValues(roll.face), [roll.face]);
    const hero = roll.side === "HERO";
    const hue = roll.face === 20 ? 44 : hero ? 90 : 17;
    useEffect(() => {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const start = performance.now() + index * 140;
        let frame: number;
        function advance(now: number) {
            const t = Math.max(0, Math.min(1, (now - start) / 715));
            setTime(t);
            if (t < 1) frame = requestAnimationFrame(advance);
        }
        frame = requestAnimationFrame(advance);
        return () => cancelAnimationFrame(frame);
    }, [index]);
    const result = roll.dodged ? text.avoided : !roll.damage ? text.miss : effectText(roll.damage, "DAMAGE");
    const label = hero ? text.yourRoll : text.enemyRoll;
    return <div className="game-die" style={{ animationDelay: index * 140 + "ms" }}>
        <svg viewBox="-2 -2 4 4" aria-hidden="true">
            {projectDie(time).map(({ index: face, points, light, matrix }) =>
                <g key={face}>
                    <polygon points={points} fill={`hsl(${hue} 40% ${light}%)`} stroke="#302a21" strokeWidth=".038" />
                    <text transform={`matrix(${matrix.join(" ")})`} y=".18" textAnchor="middle"
                        fill="#1e201a" fontSize=".68" fontWeight="800">{values[face]}</text>
                </g>)}
        </svg>
        <span className="game-die__label">
            <span>{label}</span>
            <strong>{roll.face === 20 ? text.critical : result}</strong>
            <span className="game-die__detail">d20 · {roll.face} + {roll.bonus} ({items.stats[roll.stat]}) {text.versus} {roll.target}</span>
        </span>
    </div>;
}

export default function DiceThrow({ rolls }: { rolls: Roll[] }) {
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const timer = setTimeout(() => setVisible(false), 2350);
        return () => clearTimeout(timer);
    }, []);
    if (!visible || typeof document === "undefined") return null;
    return createPortal(<div role="status" className="game-dice">
        {rolls.map((roll, i) => <Die key={i} roll={roll} index={i} />)}
    </div>, document.body);
}
