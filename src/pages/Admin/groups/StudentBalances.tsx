import { useId, useRef, useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Steps from "@/components/Controls/Steps";
import { account } from "@/i18n";
import text from "@/i18n/ru/groups.json";
import { balancePreview, fullName, resources, type Resource, type Student } from "./model";
import { grantAttempt, type Grant } from "./requests";

export type GrantHandler = (command: Grant, done: () => void, failed: (message: string) => void) => void;

type Props = {
    groupId: number; student: Student; busy: boolean; grant: GrantHandler; onHistory?: (resource?: Resource) => void;
};
const icons = { steps: <Steps />, coins: <Icon name="coin" />, points: <Icon name="student" /> };

export default function StudentBalances({ readOnly, ...props }: Props & { readOnly: boolean }) {
    const [resource, setResource] = useState<Resource>();
    const attempts = useRef<Partial<Record<Resource, Grant>>>({});
    const { student, busy, onHistory } = props;

    return <div className="group-balances" aria-live="polite">
        {resources.map(key => readOnly
            ? <span key={key} className="group-balance" data-resource={key} title={text[key]}>
                {icons[key]}{student[key]}
            </span>
            : <button key={key} type="button" className="maze-button group-balance" data-resource={key}
                title={text.adjust[key]} aria-label={[text.adjust[key], student.username, student[key]].join(" · ")}
                aria-haspopup="dialog" disabled={busy} onClick={() => setResource(key)}>
                {icons[key]}{student[key]}
            </button>)}
        {onHistory && <button className="maze-button maze-button--icon maze-button--quiet" type="button"
            title={text.history} aria-label={text.history + " · " + student.username}
            aria-haspopup="dialog" disabled={busy} onClick={() => onHistory()}>
            <svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 4v6h6M3.3 10a9 9 0 1 1 .6 6M12 7v5l3 2" />
            </svg>
        </button>}
        {resource && !readOnly && <BalanceDialog resource={resource} student={student} busy={busy}
            onClose={() => setResource(undefined)} onHistory={onHistory}
            onSave={(amount, failed) => {
                const command = grantAttempt(attempts.current[resource] ?? null, props.groupId, student.id, resource, amount);
                attempts.current[resource] = command;
                props.grant(command, () => {
                    delete attempts.current[resource];
                    setResource(undefined);
                }, failed);
            }} />}
    </div>;
}

type DialogProps = Pick<Props, "student" | "busy" | "onHistory"> & {
    resource: Resource;
    onClose: () => void;
    onSave: (amount: number, failed: (message: string) => void) => void;
};

export function BalanceDialog({ resource, student, busy, onClose, onHistory, onSave }: DialogProps) {
    const id = useId();
    const [deduct, setDeduct] = useState(false);
    const [input, setInput] = useState("");
    const [approved, setApproved] = useState<number>();
    const [error, setError] = useState("");
    const balance = student[resource];
    const preview = balancePreview(resource, balance, input, deduct);
    const checked = approved === balance;
    const disabled = busy || preview.amount === undefined || (deduct && !checked);
    const username = "@" + student.username.replace(/^@+/, "");

    function resetApproval() {
        setApproved(undefined);
        setError("");
    }

    return <Dialog className="group-grant" title={text[resource]} busy={busy} onClose={onClose} footer={<>
        <button type="button" className="maze-button" disabled={busy} onClick={onClose}>{account.requests.cancel}</button>
        <button type="submit" form={id} disabled={disabled}
            className={deduct ? "maze-button maze-button--primary" : "maze-button maze-button--accent"}>
            {deduct ? text.deductSubmit : text.grantSubmit}
        </button>
    </>}>
        <form id={id} onSubmit={event => {
            event.preventDefault();
            if (disabled || preview.amount === undefined) return;
            onSave(preview.amount, message => {
                setApproved(undefined);
                setError(message);
            });
        }}>
            <div className="group-grant__student">
                <strong>{fullName(student)}</strong>
                <span>{username}</span>
            </div>
            <div className="group-grant__actions" role="group" aria-label={text.adjust[resource]}>
                {[false, true].map(subtract => (
                    <button className="maze-button" type="button" key={String(subtract)} aria-pressed={deduct === subtract}
                        data-deduct={subtract} disabled={busy || (subtract && balance === 0)}
                        onClick={() => { setDeduct(subtract); resetApproval(); }}>
                        {subtract ? text.deductSubmit : text.grantSubmit}
                    </button>
                ))}
            </div>
            <label className="maze-field">{text.amount}
                <input className="maze-input" type="text" inputMode="numeric" autoComplete="off" required
                    value={input} placeholder="0" aria-invalid={!!preview.error} disabled={busy}
                    aria-describedby={id + "-summary"}
                    onChange={event => { setInput(event.target.value); resetApproval(); }} />
            </label>
            <div className="group-grant__summary" id={id + "-summary"} aria-live="polite">
                <span>{text.currentBalance} <strong>{balance}</strong></span>
                <span>{deduct ? text.afterDeduct : text.afterGrant}
                    <strong data-deduct={deduct}>{preview.after ?? "—"}</strong>
                </span>
                {preview.error && <p className="maze-error">{preview.error}</p>}
            </div>
            {deduct && <label className="group-grant__approval">
                <input type="checkbox" required disabled={busy || preview.amount === undefined}
                    checked={checked} onChange={event => setApproved(event.target.checked ? balance : undefined)} />
                {text.confirmDeduct}
            </label>}
            {error && <p className="maze-error" role="alert">{error}</p>}
            {onHistory && <button className="maze-button maze-button--quiet" type="button" disabled={busy}
                aria-haspopup="dialog" onClick={() => { onClose(); onHistory(resource); }}>{text.historyFor[resource]}</button>}
        </form>
    </Dialog>;
}
