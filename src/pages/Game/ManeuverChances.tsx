import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import { common } from "@/i18n";
import game from "@/i18n/ru/game.json";
import text from "@/i18n/ru/maneuvers.json";
import type { Battle } from "./model";
import "./ManeuverChances.css";

function delta(n: number) {
    return n > 0 ? "+" + n : String(n).replace("-", "−");
}

export default function ManeuverChances({ battle }: { battle: Battle }) {
    const [open, setOpen] = useState(false);
    const data = battle.maneuvers;
    if (!data) return <span className="battle-arrow" aria-hidden="true" />;
    const close = () => setOpen(false);
    return <>
        <button type="button" className="maneuver-chances" aria-label={text.title} title={text.title}
            aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>%</button>
        {open && <Dialog title={text.title} className="maneuver-dialog" onClose={close}
            footer={<button className="maze-button" type="button" onClick={close}>{common.close}</button>}>
            <table>
                <thead><tr><th /><th>{text.base}</th><th>{text.bonus}</th><th>{text.penalty}</th><th>{text.total}</th></tr></thead>
                <tbody>
                    <tr><th>{game.dodge}</th><td>65%</td><td>{delta(data.dodge_bonus)}</td>
                        <td>{delta(-data.dodge_penalty)}</td><td>{battle.dodge_chance}%</td></tr>
                    <tr><th>{game.defense}</th><td>60%</td><td>{delta(data.defend_bonus)}</td>
                        <td>0</td><td>{battle.defend_chance}%</td></tr>
                    <tr><th>{game.flee}</th><td>40%</td><td>{delta(data.flee_bonus)}</td>
                        <td>{delta(-data.flee_penalty)}</td><td>{battle.flee_chance}%</td></tr>
                </tbody>
            </table>
            <p><strong>{game.dodge}</strong> · {text.dodge}. {game.reduceHint.replace("{value}", String(battle.dodge_reduction))}</p>
            <p><strong>{game.defense}</strong> · {text.defend}. {game.defendHint.replace("{value}", String(battle.defense_bonus))}</p>
            <p><strong>{game.flee}</strong> · {text.flee}. {game.fleeHint}</p>
            <p>{text.chance}</p>
            <p>{text.impact}</p>
            <p><strong>{text.load}</strong><br />{text.equipped} · {data.worn}<br />{text.packed} · {data.packed}</p>
            <p>{text.weight}</p>
        </Dialog>}
    </>;
}
