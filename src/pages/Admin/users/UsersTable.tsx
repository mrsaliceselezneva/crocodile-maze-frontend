import { useLayoutEffect } from "react";
import Icon, { type IconName } from "@/components/Controls/Icon";
import { usePopover } from "@/components/Controls/usePopover";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { adminUsers as text } from "@/i18n";
import CodeforcesHandle from "../../AccountPage/CodeforcesHandle";
import StudentStatsButton from "../StudentStatsButton";
import { rowActions, type AdminUser, type RowAction, type SortColumn, type UserDialogState, type UserFilter } from "./users";

const actionIcons: Record<RowAction, IconName> = {
    approve: "check",
    accept: "check",
    makeTeacher: "teacher",
    makeStudent: "student",
    returnToGuest: "role",
    password: "password",
    delete: "trash",
};

type Props = Pick<UserFilter, "order" | "descending"> & {
    onSort: (column: SortColumn) => void;
    rows: AdminUser[];
    adminId: number;
    onOpen: (dialog: UserDialogState) => void;
};

function RowActions({ row, adminId, onOpen }: Pick<Props, "adminId" | "onOpen"> & { row: AdminUser }) {
    const { id, open, setOpen, popup, trigger } = usePopover("right");
    useLayoutEffect(() => {
        if (open) popup.current?.querySelector("button")?.focus({ preventScroll: true });
    }, [open, popup]);

    return (
        <div className="users-actions">
            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                title={text.action.edit} aria-label={`${text.action.edit} ${row.username}`}
                onClick={() => onOpen({ action: "edit", row })}>
                <Icon name="edit" />
            </button>
            <button type="button" className="maze-button maze-button--icon maze-button--quiet" ref={trigger}
                title={text.actions} aria-label={`${text.actions} · ${row.username}`} aria-expanded={open} aria-haspopup="menu"
                aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}
                onKeyDown={event => {
                    if (event.key === "ArrowDown") {
                        event.preventDefault();
                        setOpen(true);
                    }
                }}>
                <Icon name="more" />
            </button>
            {open && (
                <div className="maze-popup" popover="manual" ref={popup} id={id} role="menu" aria-label={text.actions}
                    onKeyDown={event => {
                        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                        event.preventDefault();
                        const items = Array.from(event.currentTarget.querySelectorAll("button"));
                        const index = items.indexOf(event.target as HTMLButtonElement);
                        const delta = event.key === "ArrowDown" ? 1 : -1;
                        items[(index + delta + items.length) % items.length]?.focus();
                    }}>
                    {rowActions(row, adminId).map(action => (
                        <button key={action} type="button" role="menuitem"
                            className={action === "delete" ? "users-delete" : undefined}
                            onClick={() => {
                                setOpen(false);
                                trigger.current?.focus();
                                onOpen({ action, row });
                            }}>
                            <Icon name={actionIcons[action]} />
                            {text.action[action]}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

const columns = ["id", "first_name", "last_name", "username", "role"] as const;

export default function UsersTable({ rows, adminId, onOpen, order, descending, onSort }: Props) {
    return (
        <table className="requests__table users-table" aria-label={text.title}>
            <thead>
                <tr>
                    {columns.map(column => (
                        <th key={column} scope="col"
                            aria-sort={order === column ? (descending ? "descending" : "ascending") : undefined}>
                            <button type="button" className="users-sort" onClick={() => onSort(column)}>
                                {text.columns[column]}<span aria-hidden="true" />
                            </button>
                        </th>
                    ))}
                    <th scope="col">{text.actions}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(row => (
                    <tr key={row.id}>
                        <td className="student-id">{row.id}</td>
                        <th scope="row">
                            <div className="requests__student">
                                <DiceAvatar avatar={row.avatar} />
                                <span>{row.first_name}</span>
                            </div>
                        </th>
                        <td className="users-surname">{row.last_name}</td>
                        <td className="requests__handle">
                            <CodeforcesHandle username={row.username} />
                            {row.id === adminId && <small>{text.self}</small>}
                        </td>
                        <td>{text.roles[row.role]}
                            {row.role === "STUDENT" && <StudentStatsButton userId={adminId} student={row} />}
                        </td>
                        <td><RowActions row={row} onOpen={onOpen} adminId={adminId} /></td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
