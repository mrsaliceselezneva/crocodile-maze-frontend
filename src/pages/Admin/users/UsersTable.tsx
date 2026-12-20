import {
    ArrowDownOutlined, ArrowUpOutlined, CheckOutlined, EditOutlined, EllipsisOutlined,
    KeyOutlined, LockOutlined, SwapOutlined, UnlockOutlined,
} from "@ant-design/icons";
import { Button, Dropdown, Select, Tooltip } from "antd";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { adminUsers as text } from "@/i18n";
import { optionsFor } from "../options";
import CodeforcesHandle from "../../AccountPage/CodeforcesHandle";
import { rowActions, userStatus, type AdminUser, type SortColumn, type UserDialogState, type UserFilter } from "./users";

type Props = {
    rows: AdminUser[];
    adminId: number;
    filter: UserFilter;
    onSort: (order: SortColumn) => void;
    onOpen: (dialog: UserDialogState) => void;
};

const columns = optionsFor(text.columns);
const icons = {
    role: <SwapOutlined aria-hidden="true" />,
    password: <KeyOutlined aria-hidden="true" />,
    block: <LockOutlined aria-hidden="true" />,
    unblock: <UnlockOutlined aria-hidden="true" />,
    approve: <CheckOutlined aria-hidden="true" />,
    accept: <CheckOutlined aria-hidden="true" />,
};

function RowActions({ row, adminId, onOpen }: Pick<Props, "adminId" | "onOpen"> & { row: AdminUser }) {
    const items = rowActions(row, adminId).map(action => ({
        key: action,
        icon: icons[action],
        label: text.action[action],
        danger: action === "block",
        onClick: () => onOpen({ action, row }),
    }));
    return (
        <div className="users-actions">
            <Tooltip title={text.action.edit}>
                <Button
                    type="text"
                    icon={<EditOutlined aria-hidden="true" />}
                    aria-label={`${text.action.edit} ${row.username}`}
                    onClick={() => onOpen({ action: "edit", row })}
                />
            </Tooltip>
            <Dropdown menu={{ items }} trigger={["click"]} placement="bottomRight">
                <Button type="text" aria-label={`${text.actions} · ${row.username}`} icon={<EllipsisOutlined aria-hidden="true" />} />
            </Dropdown>
        </div>
    );
}

export default function UsersTable({ rows, adminId, filter, onSort, onOpen }: Props) {
    const { order, descending } = filter;
    const arrow = descending ? <ArrowDownOutlined aria-hidden="true" /> : <ArrowUpOutlined aria-hidden="true" />;
    const reverse = descending ? text.ascending : text.descending;
    return (
        <>
            <div className="users-mobile-sort">
                <Select aria-label={text.sort} value={order} options={columns} onChange={onSort} />
                <Button icon={arrow} title={reverse} aria-label={reverse} onClick={() => onSort(order)} />
            </div>
            <table className="users-table" aria-label={text.title}>
                <thead>
                    <tr>
                        {columns.map(({ label, value }) => (
                            <th
                                key={value}
                                scope="col"
                                className={`users-cell--${value}`}
                                aria-sort={order !== value ? "none" : descending ? "descending" : "ascending"}
                            >
                                <button type="button" onClick={() => onSort(value)}>
                                    {label}{order === value && arrow}
                                </button>
                            </th>
                        ))}
                        <th className="users-cell--actions" scope="col">{text.actions}</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.id}>
                            <td className="users-cell--id">{row.id}</td>
                            <th className="users-cell--first_name" scope="row">
                                <DiceAvatar avatar={row.avatar} />
                                {row.first_name || "—"}
                                <span className="users-mobile-name"> {row.last_name}</span>
                            </th>
                            <td className="users-cell--last_name">{row.last_name || "—"}</td>
                            <td className="users-cell--username">
                                <CodeforcesHandle username={row.username} />
                                {row.id === adminId && <small>{text.self}</small>}
                            </td>
                            <td className="users-cell--role">{text.roles[row.role]}</td>
                            <td className="users-cell--status">
                                <span className="users-status" data-status={userStatus(row)}>{text.statuses[userStatus(row)]}</span>
                            </td>
                            <td className="users-cell--actions">
                                <RowActions row={row} onOpen={onOpen} adminId={adminId} />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}
