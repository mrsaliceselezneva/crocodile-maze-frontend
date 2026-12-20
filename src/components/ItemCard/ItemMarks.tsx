import { items as text } from "@/i18n";
import type { GameItem } from "./item";
import "./ItemMarks.css";

function Pocket() {
    return (
        <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path fill="#945336" stroke="#43291e" d="M2.5 4h19v12l-2 2.5L12 22l-7.5-3.5-2-2.5Z" />
            <path fill="#ba7342" d="M3.3 7h17.4v7.5l-1.6 2.2-7.1 3.2-7.1-3.2-1.6-2.2Z" />
            <path stroke="#f4cb8f" strokeDasharray="1.5 2" d="M5 10v5.5l7 3.1 7-3.1V10" />
            <path fill="#d89453" stroke="#53321e" d="M2 3h20v5l-10 4L2 8Z" />
            <path stroke="#ffda91" strokeWidth="1.5" d="M3 4h18" />
            <circle cx="12" cy="9" r="2" fill="#ffdf87" stroke="#724323" />
        </svg>
    );
}

export function Hourglass() {
    return (
        <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path fill="#314849" stroke="#c5e0dc" strokeWidth="1.5"
                d="M5 4h14c0 5-4 6-5 8 1 2 5 3 5 8H5c0-5 4-6 5-8-1-2-5-3-5-8Z" />
            <path fill="#ffdb78" d="M7.4 7h9.2L12 11.6ZM6.5 19l5.5-4.1 5.5 4.1Z" />
            <path stroke="#ffe592" strokeWidth="1.25" d="M12 10v6" />
            <path fill="#d3964d" stroke="#774222" d="M3 1h18v3H3zM3 20h18v3H3z" />
            <path stroke="#ffdf8d" strokeWidth="1.5" d="M4 1.8h16M4 20.8h16" />
        </svg>
    );
}

type MarkProps = {
    kind: "size" | "action";
    label: string;
    double: boolean;
};

export function Symbols({ kind, double }: Pick<MarkProps, "kind" | "double">) {
    const Icon = kind === "size" ? Pocket : Hourglass;
    return <><Icon />{double && <Icon />}</>;
}

function Mark({ kind, label, double }: MarkProps) {
    return (
        <button type="button" className={`item-card__${kind}`} aria-label={label}
            onClick={event => event.currentTarget.focus({ preventScroll: true })}>
            <Symbols kind={kind} double={double} />
        </button>
    );
}

type Props = { item: Pick<GameItem, "category" | "size" | "action_type"> };

export default function ItemMarks({ item }: Props) {
    const { category, size, action_type } = item;
    const hint = category === "WEAPON" ? text.weaponHints[size] : text.sizeHints[size];
    return (
        <div className="item-card__marks">
            <Mark kind="size" label={hint} double={size === "LARGE"} />
            <Mark kind="action" label={text.actionHints[action_type]} double={action_type === "FULL"} />
        </div>
    );
}
