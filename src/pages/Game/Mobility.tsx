import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import { common } from "@/i18n";
import game from "@/i18n/ru/game.json";
import text from "@/i18n/ru/traces.json";
import type { Battle } from "./model";
import "./Mobility.css";

function delta(n: number) {
    return n > 0 ? "+" + n : String(n).replace("-", "−");
}

export default function Mobility({ battle }: { battle: Battle }) {
    const [open, setOpen] = useState(false);
    const data = battle.mobility;
    if (!data) return <span className="battle-arrow" aria-hidden="true" />;
    const close = () => setOpen(false);
    return <>
        <button type="button" className="mobility-button" aria-label={text.chances} title={text.chances}
            aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>%</button>
        {open && <Dialog title={text.chances} className="mobility-dialog" onClose={close}
            footer={<button className="maze-button" type="button" onClick={close}>{common.close}</button>}>
            <table>
                <thead><tr><th /><th>{game.dodge}</th><th>{game.flee}</th></tr></thead>
                <tbody>
                    <tr><th>{text.base}</th><td>65%</td><td>40%</td></tr>
                    <tr><th>{text.agility}</th><td>{delta(data.agility_bonus)}</td><td>{delta(data.agility_bonus)}</td></tr>
                    <tr><th>{text.penalty}</th><td>{delta(-data.dodge_penalty)}</td><td>{delta(-data.flee_penalty)}</td></tr>
                </tbody>
                <tfoot><tr><th>{text.total}</th><td>{battle.dodge_chance}%</td><td>{battle.flee_chance}%</td></tr></tfoot>
            </table>
            <p><strong>{text.load}</strong></p>
            <p>{text.equipped} · {data.worn}<br />{text.packed} · {data.packed}</p>
            <p>{text.weight}</p>
            <p>{text.hint}</p>
        </Dialog>}
    </>;
}
