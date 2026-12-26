import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import CompanionIcon from "@/components/ItemCard/CompanionIcon";
import { items } from "@/i18n";
import game from "@/i18n/ru/game.json";
import type { ForgeOptions, Material } from "./model";
import type { Controls } from "./useRun";

const text = game.forge;

type GroupProps = {
    name: keyof ForgeOptions;
    options: Material[];
    selected?: Material;
    select: (item: Material) => void;
};

function Choice({ name, options, selected, select }: GroupProps) {
    const swords = name === "swords";
    return <fieldset className="game-forge">
        <legend><Icon name={swords ? "sword" : "shield"} /> {swords ? text.sword : text.shield}</legend>
        {!options.length && <p>{swords ? text.noSword : text.noShield}</p>}
        {options.map(item => <label key={item.id}>
            <input type="radio" name={name} value={item.id} checked={selected === item} onChange={() => select(item)} />
            <span>{item.name}</span><b>{swords ? text.attack : text.defense} {item.value}</b>
        </label>)}
    </fieldset>;
}

type Props = Controls & { options: ForgeOptions; spellId: number; back: () => void; close: () => void };

export default function Forge({ options, spellId, act, busy, back, close }: Props) {
    const [sword, setSword] = useState<Material>();
    const [shield, setShield] = useState<Material>();
    const [review, setReview] = useState(false);
    // Никакого автоматического выбора. При смене предметов в другой вкладке подтверждение теряет силу.
    const ready = sword && shield && sword.id !== shield.id && options.swords.includes(sword) && options.shields.includes(shield);
    const summary = ready && <div className="game-forge__result">
        <CompanionIcon kind="FORGED" /><strong>{game.companion.names.FORGED}</strong>
        <span><Icon name="sword" /> {text.attack} {sword.value}</span>
        <span><Icon name="shield" /> {text.defense} {shield.value}</span>
    </div>;
    if (review && ready) return <Dialog key="confirm" title={text.confirm} className="companion-dialog" busy={busy}
        onClose={() => setReview(false)} footer={<>
            <button className="maze-button" type="button" onClick={() => setReview(false)}>{text.back}</button>
            <button type="button" className="maze-button maze-button--primary" data-action="FORGE" disabled={busy}
                onClick={event => {
                    if (event.detail > 1) return;
                    close();
                    act({ action: "FORGE", item_id: spellId, sword_id: sword.id, shield_id: shield.id, confirmed: true });
                }}>{text.submit}</button>
        </>}>
        <p className="game-forge__warning"><Icon name="warning" /> {text.warning}</p>
        <strong>«{sword.name}» · «{shield.name}»</strong>
        {summary}
        <p>{text.upkeep}</p>
    </Dialog>;

    return <Dialog key="select" title={items.magicEffects.FORGED} className="companion-dialog" busy={busy} onClose={close}
        footer={<>
            <button className="maze-button" type="button" onClick={back}>{text.back}</button>
            <button type="button" className="maze-button maze-button--accent" disabled={busy || !ready}
                onClick={() => setReview(true)}>{text.review}</button>
        </>}>
        <p>{text.choose}</p>
        <Choice name="swords" options={options.swords} selected={sword} select={item => { setReview(false); setSword(item); }} />
        <Choice name="shields" options={options.shields} selected={shield} select={item => { setReview(false); setShield(item); }} />
        {summary}
    </Dialog>;
}
