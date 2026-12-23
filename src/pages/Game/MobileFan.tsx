import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import { items } from "@/i18n";
import text from "@/i18n/ru/game.json";
import fan from "@/i18n/ru/mobileFan.json";
import { cardKey, fanPlace, moveSelection, selectedIndex, swipeKey, type Card } from "./MobileFanModel";
import type { CardAction } from "./model";
import "./MobileFan.css";

const verbs = {
    ATTACK: text.attack, GUARD: text.guard, CAST: text.cast, USE: text.use, SWAP: text.swap,
    DODGE: text.dodgeAction, DEFEND: text.defendAction, FLEE: fan.flee,
};

type Props = {
    cards: Card[];
    act: (action: CardAction) => void;
    busy: boolean;
    renderCard: (card: Card) => ReactNode;
};

export default function MobileFan({ cards, act, busy, renderCard }: Props) {
    const [selected, select] = useState(() => cards.length ? cardKey(cards[selectedIndex(cards, "")]) : "");
    const start = useRef<{ id: number; x: number; y: number } | null>(null);
    const swiped = useRef(false);
    const current = selectedIndex(cards, selected);
    const active = cards[current];
    if (!active) return null;

    function move(key: string) {
        if (busy) return;
        const index = moveSelection(key, current, cards.length);
        if (index !== undefined) select(cardKey(cards[index]));
        return index;
    }

    function navigate(event: KeyboardEvent<HTMLElement>) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const index = move(event.key);
        if (index === undefined) return;
        event.preventDefault();
        if ((event.target as HTMLElement).getAttribute("role") === "radio") {
            event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[index].focus({ preventScroll: true });
        }
    }

    const action = active.command.action;
    return <section className="mobile-fan" onKeyDown={navigate}>
        <div className="mobile-fan__cards" role="radiogroup" aria-label={fan.label}
            onDragStart={event => event.preventDefault()}
            onPointerDown={event => {
                if (busy || !event.isPrimary || event.button !== 0) return;
                swiped.current = false;
                start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            }}
            onPointerCancel={() => { start.current = null; }}
            onPointerUp={event => {
                const from = start.current;
                if (!from || event.pointerId !== from.id) return;
                start.current = null;
                const key = swipeKey(event.clientX - from.x, event.clientY - from.y);
                if (!key) return;
                // После pointerup браузер может отправить click по исходной карте.
                swiped.current = true;
                move(key);
            }}>
            {cards.map((card, index) => {
                const { offset, sideCount, angle } = fanPlace(index, current, cards.length);
                const style = {
                    "--offset": offset, "--side": Math.sign(offset), "--cards": sideCount,
                    "--angle": angle + "deg", "--depth": Math.abs(offset),
                } as CSSProperties;
                const { title, effect, source, hint, reason, speed } = card;
                const description = [title, effect, source, hint, reason, speed === 0 ? items.spellAction : speed === 1
                    ? items.actionHints.QUICK : items.actionHints.FULL].filter(Boolean).join(" · ");
                return <button key={cardKey(card)} type="button" className="battle-card" role="radio"
                    style={style} aria-checked={index === current} tabIndex={index === current ? 0 : -1}
                    data-card={card.command.action} data-blocked={!!reason} disabled={busy}
                    aria-label={description} title={description}
                    onClick={event => {
                        if (!swiped.current || event.detail === 0) select(cardKey(card));
                    }}>
                    {renderCard(card)}
                </button>;
            })}
            <span className="mobile-fan__dots" aria-hidden="true">
                {cards.map((card, index) => <span key={cardKey(card)} data-active={index === current} />)}
            </span>
        </div>
        <div className="mobile-fan__controls">
            <button type="button" className="maze-button maze-button--icon" aria-label={fan.previous}
                disabled={busy || cards.length < 2} onClick={() => move("ArrowLeft")}><Icon name="chevron" /></button>
            <button type="button" className="maze-button maze-button--accent" data-action={action}
                aria-live="polite" aria-label={[active.reason || verbs[action], active.title, active.effect].join(" · ")}
                disabled={busy || !!active.reason}
                onClick={event => { if (event.detail <= 1) act(active.command); }}>
                {active.reason || verbs[action]}
            </button>
            <button type="button" className="maze-button maze-button--icon" aria-label={fan.next}
                disabled={busy || cards.length < 2} onClick={() => move("ArrowRight")}><Icon name="chevron" /></button>
        </div>
    </section>;
}
