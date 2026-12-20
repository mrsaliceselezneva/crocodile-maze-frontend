import { useLayoutEffect, useRef, useState } from "react";
import Steps from "@/components/Controls/Steps";
import { usePopover } from "@/components/Controls/usePopover";
import text from "@/i18n/ru/groups.json";
import { maxSteps, type Student } from "./model";
import type { Change } from "./requests";

type Grant = Extract<Change, { action: "steps" }>;
export type GrantHandler = (command: Grant, done: () => void) => void;

export default function StepGrant({ groupId, student, busy, grant }: {
    groupId: number; student: Student; busy: boolean; grant: GrantHandler;
}) {
    const { id, open, setOpen, popup, trigger } = usePopover("right");
    const [amount, setAmount] = useState("1");
    const attempt = useRef<Grant | null>(null);
    const available = maxSteps - student.steps;
    const label = available ? text.grant : text.fullBalance;
    useLayoutEffect(() => {
        if (!open) return;
        const input = popup.current?.querySelector("input");
        input?.focus({ preventScroll: true });
        input?.select();
    }, [open, popup]);

    return (
        <>
            <button type="button" className="maze-button group-balance" ref={trigger} title={label}
                aria-label={label + " · " + student.username + " · " + student.steps}
                aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
                onClick={() => setOpen(!open)} disabled={busy || !available}>
                <Steps />{student.steps}
            </button>
            {open && (
                <div className="maze-popup group-grant" ref={popup} id={id} role="dialog" popover="manual"
                    aria-label={text.grant}>
                    <form onSubmit={event => {
                        event.preventDefault();
                        if (busy) return;
                        // Повтор после сетевой ошибки должен использовать тот же ключ начисления.
                        if (attempt.current?.amount !== Number(amount)) {
                            attempt.current = {
                                action: "steps", groupId, studentId: student.id, amount: Number(amount),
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
                        <label className="maze-field">{text.amount}
                            <input className="maze-input" type="number" step={1} required inputMode="numeric"
                                min={1} max={available} value={amount} onChange={event => setAmount(event.target.value)}
                                disabled={busy} />
                        </label>
                        <button className="maze-button maze-button--accent" type="submit" disabled={busy}>
                            {text.grantSubmit}
                        </button>
                    </form>
                </div>
            )}
        </>
    );
}
