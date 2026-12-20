import {
    CheckOutlined, EditOutlined, EllipsisOutlined,
    KeyOutlined, LockOutlined, SwapOutlined, UnlockOutlined,
} from "@ant-design/icons";
import { Button, Dropdown, Tooltip } from "antd";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, adminUsers as text } from "@/i18n";
import CodeforcesHandle from "../../AccountPage/CodeforcesHandle";
import { rowActions, userStatus, type AdminUser, type UserDialogState } from "./users";

type Props = {
    rows: AdminUser[];
    adminId: number;
    onOpen: (dialog: UserDialogState) => void;
};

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

export default function UsersTable({ rows, adminId, onOpen }: Props) {
    return (
        <table className="requests__table users-table" aria-label={text.title}>
            <thead>
                <tr>
                    <th scope="col">{account.requests.student}</th>
                    <th scope="col">{account.profile.codeforces}</th>
                    <th scope="col">{text.columns.role}</th>
                    <th scope="col">{text.columns.status}</th>
                    <th scope="col">{text.actions}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(row => (
                    <tr key={row.id}>
                        <th scope="row">
                            <div className="requests__student">
                                <DiceAvatar avatar={row.avatar} />
                                <span>{[row.first_name, row.last_name].filter(Boolean).join(" ") || account.requests.unnamed}</span>
                            </div>
                        </th>
                        <td className="requests__handle">
                            <CodeforcesHandle username={row.username} />
                            {row.id === adminId && <small>{text.self}</small>}
                        </td>
                        <td>{text.roles[row.role]}</td>
                        <td>
                            <span className="users-status" data-status={userStatus(row)}>{text.statuses[userStatus(row)]}</span>
                        </td>
                        <td><RowActions row={row} onOpen={onOpen} adminId={adminId} /></td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
