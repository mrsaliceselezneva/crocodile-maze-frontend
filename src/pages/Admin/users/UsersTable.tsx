import {
    CaretDownOutlined, CaretUpOutlined, CheckOutlined, EditOutlined, EllipsisOutlined, KeyOutlined, SwapOutlined,
} from "@ant-design/icons";
import { Button, Dropdown, Tooltip } from "antd";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, adminUsers as text } from "@/i18n";
import CodeforcesHandle from "../../AccountPage/CodeforcesHandle";
import { rowActions, type AdminUser, type SortColumn, type UserDialogState, type UserFilter } from "./users";

type Props = Pick<UserFilter, "order" | "descending"> & {
    onSort: (column: SortColumn) => void;
    rows: AdminUser[];
    adminId: number;
    onOpen: (dialog: UserDialogState) => void;
};

const icons = {
    role: <SwapOutlined aria-hidden="true" />,
    password: <KeyOutlined aria-hidden="true" />,
    approve: <CheckOutlined aria-hidden="true" />,
    accept: <CheckOutlined aria-hidden="true" />,
};

function RowActions({ row, adminId, onOpen }: Pick<Props, "adminId" | "onOpen"> & { row: AdminUser }) {
    const items = rowActions(row, adminId).map(action => ({
        key: action,
        icon: icons[action],
        label: text.action[action],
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

const columns = ["first_name", "last_name", "username", "role"] as const;

export default function UsersTable({ rows, adminId, onOpen, order, descending, onSort }: Props) {
    return (
        <table className="requests__table users-table" aria-label={text.title}>
            <thead>
                <tr>
                    {columns.map(column => (
                        <th key={column} scope="col"
                            aria-sort={order === column ? (descending ? "descending" : "ascending") : undefined}>
                            <button type="button" className="users-sort" onClick={() => onSort(column)}>
                                {text.columns[column]}
                                <span aria-hidden="true">
                                    <CaretUpOutlined />
                                    <CaretDownOutlined />
                                </span>
                            </button>
                        </th>
                    ))}
                    <th scope="col">{text.actions}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(row => (
                    <tr key={row.id}>
                        <th scope="row">
                            <div className="requests__student">
                                <DiceAvatar avatar={row.avatar} />
                                <span>{row.first_name || (!row.last_name && account.requests.unnamed)}</span>
                            </div>
                        </th>
                        <td className="users-surname">{row.last_name}</td>
                        <td className="requests__handle">
                            <CodeforcesHandle username={row.username} />
                            {row.id === adminId && <small>{text.self}</small>}
                        </td>
                        <td>{text.roles[row.role]}</td>
                        <td><RowActions row={row} onOpen={onOpen} adminId={adminId} /></td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
