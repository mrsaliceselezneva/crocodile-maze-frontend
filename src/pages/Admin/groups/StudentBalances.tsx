import { useLayoutEffect, useRef, useState } from "react";
import Icon from "@/components/Controls/Icon";
import Steps from "@/components/Controls/Steps";
import { usePopover } from "@/components/Controls/usePopover";
import text from "@/i18n/ru/groups.json";
import { maxSteps, resources, type Resource, type Student } from "./model";
import type { Change } from "./requests";

type Grant = Extract<Change, { action: "grant" }>;
export type GrantHandler = (command: Grant, done: () => void) => void;

type Props = {
    groupId: number; student: Student; busy: boolean; grant: GrantHandler; onHistory: (resource?: Resource) => void;
};
const icons = { steps: <Steps />, coins: <Icon name="coin" />, points: <Icon name="student" /> };

export default function StudentBalances({ teacher, ...props }: Props & { teacher: boolean }) {
    return <div className="group-balances" aria-live="polite">
        {resources.map(resource => teacher
            ? <span key={resource} className="group-balance" data-resource={resource} title={text[resource]}>
                {icons[resource]}{props.student[resource]}
            </span>
            : <ResourceGrant key={resource} resource={resource} {...props} />)}
        {!teacher && <button className="maze-button maze-button--icon maze-button--quiet" type="button"
            title={text.history} aria-label={text.history + " · " + props.student.username}
            aria-haspopup="dialog" disabled={props.busy} onClick={() => props.onHistory()}>
            <svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 4v6h6M3.3 10a9 9 0 1 1 .6 6M12 7v5l3 2" />
            </svg>
        </button>}
    </div>;
}

function ResourceGrant({ groupId, student, busy, grant, resource, onHistory }: Props & { resource: Resource }) {
    const { id, open, setOpen, popup, trigger } = usePopover("right");
    const [amount, setAmount] = useState("1");
    const attempt = useRef<Grant | null>(null);
    const balance = student[resource];
    const limit = resource === "steps" ? maxSteps : Number.MAX_SAFE_INTEGER;
    const available = Math.min(maxSteps, limit - balance);
    const label = available ? text.grant[resource] : text[resource] + " · " + text.fullBalance;
    useLayoutEffect(() => {
        if (!open) return;
        const input = popup.current?.querySelector("input");
        input?.focus({ preventScroll: true });
        input?.select();
    }, [open, popup]);

    return (
        <>
            <button type="button" className="maze-button group-balance" ref={trigger} title={label}
                data-resource={resource} aria-label={label + " · " + student.username + " · " + balance}
                aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
                onClick={() => setOpen(!open)} disabled={busy || !available}>
                {icons[resource]}{balance}
            </button>
            {open && (
                <div className="maze-popup group-grant" ref={popup} id={id} role="dialog" popover="manual"
                    aria-label={label}>
                    <form onSubmit={event => {
                        event.preventDefault();
                        if (busy) return;
                        // Повтор после сетевой ошибки должен использовать тот же ключ начисления.
                        if (attempt.current?.amount !== Number(amount)) {
                            attempt.current = {
                                action: "grant", groupId, studentId: student.id, resource, amount: Number(amount),
                                requestId: crypto.randomUUID(),
                            };
                        }
                        grant(attempt.current, () => {
                            attempt.current = null;
                            setAmount("1");
                            setOpen(false);
                            trigger.current?.focus({ preventScroll: true });
                        });
                    }}>
                        <label className="maze-field">{text.amount[resource]}
                            <input className="maze-input" type="number" step={1} required inputMode="numeric"
                                min={1} max={available} value={amount} onChange={event => setAmount(event.target.value)}
                                disabled={busy} />
                        </label>
                        <button className="maze-button maze-button--accent" type="submit" disabled={busy}>
                            {text.grantSubmit}
                        </button>
                        <button className="maze-button" type="button" disabled={busy} aria-haspopup="dialog"
                            onClick={() => {
                                setOpen(false);
                                trigger.current?.focus({ preventScroll: true });
                                onHistory(resource);
                            }}>{text.historyFor[resource]}</button>
                    </form>
                </div>
            )}
        </>
    );
}
