import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import Icon from "@/components/Controls/Icon";
import { usePopover } from "@/components/Controls/usePopover";
import { mazes as text } from "@/i18n";
import type { MazeSummary } from "./model";
import "./MazeActions.css";

const icons = { view: "eye", edit: "edit", copy: "copy", remove: "trash" } as const;
export type MazeAction = keyof typeof icons;
const actions = Object.keys(icons) as MazeAction[];

type Props = {
    row: MazeSummary;
    busy: boolean;
    onAction: (action: MazeAction) => void;
};

function ActionMenu({ row, busy, onAction }: Props) {
    const { id, open, setOpen, popup, trigger } = usePopover("right");
    const focusLast = useRef(false);
    useLayoutEffect(() => {
        if (!open) return;
        if (busy) {
            setOpen(false);
            return;
        }
        const selector = focusLast.current ? "button:last-child" : "button:first-child";
        popup.current?.querySelector<HTMLButtonElement>(selector)?.focus();
        focusLast.current = false;
    }, [busy, open, popup, setOpen]);

    function choose(action: MazeAction) {
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
        onAction(action);
    }

    function navigate(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key === "Tab") {
            setOpen(false);
            trigger.current?.focus({ preventScroll: true });
            return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const items = Array.from(event.currentTarget.querySelectorAll("button"));
        const index = items.indexOf(event.target as HTMLButtonElement);
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
            : (index + delta + items.length) % items.length;
        items[next].focus();
    }

    return (
        <>
            <button type="button" className="maze-button maze-button--icon" ref={trigger} disabled={busy}
                title={text.actions} aria-label={text.actions + " · " + row.code} aria-haspopup="menu"
                aria-controls={open ? id : undefined} aria-expanded={open} onClick={() => setOpen(!open)}
                onKeyDown={event => {
                    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                    event.preventDefault();
                    focusLast.current = event.key === "ArrowUp";
                    setOpen(true);
                }}>
                <Icon name="more" />
            </button>
            {open && (
                <div className="maze-popup" popover="manual" ref={popup} id={id} role="menu"
                    aria-label={text.actions} onKeyDown={navigate}>
                    {actions.map(action => (
                        <button key={action} type="button" role="menuitem" tabIndex={-1} data-action={action}
                            disabled={busy} onClick={() => choose(action)}>
                            <Icon name={icons[action]} />{text[action]}
                        </button>
                    ))}
                </div>
            )}
        </>
    );
}

export default function MazeActions({ row, busy, onAction }: Props) {
    return (
        <div className="maze-list__actions" onClick={event => event.stopPropagation()}>
            {row.status === "IN_USE" ? (
                <button className="maze-button maze-button--icon" type="button" disabled={busy}
                    title={text.view} aria-label={text.view + " " + row.code} onClick={() => onAction("view")}>
                    <Icon name="eye" />
                </button>
            ) : <ActionMenu row={row} busy={busy} onAction={onAction} />}
        </div>
    );
}
