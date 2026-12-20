import { useState } from "react";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { Alert, App, Button, Empty, Input, Pagination, Select, Spin } from "antd";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import type { User } from "@/api/auth";
import { common, adminUsers as text } from "@/i18n";
import UserDialog from "./UserDialog";
import UsersTable from "./UsersTable";
import { initialFilter, readAdminUser, userParams, type UserDialogState } from "./users";
import "./UsersPage.css";

const roles = optionsFor(text.roles);
const statuses = optionsFor({ ACTIVE: text.statuses.ACTIVE, BLOCKED: text.statuses.BLOCKED });

export default function UsersPage({ user }: { user: User }) {
    const { message } = App.useApp();
    const [dialog, open] = useState<UserDialogState | null>(null);
    const { top, query, filter, search, setSearch, searching, update, reset, changePage } =
        useAdminList(user.id, "users", initialFilter, userParams, readAdminUser);
    const data = query.data;
    const filtered = !!(filter.search || filter.role || filter.status);

    return (
        <section className="admin-users" aria-label={text.title} ref={top}>
            <div className="admin-toolbar users-filters" role="group" aria-label={text.toolbar}>
                <Input
                    className="users-search" type="search" allowClear maxLength={301}
                    aria-label={text.search} placeholder={text.search} prefix={<SearchOutlined aria-hidden="true" />}
                    value={search} onChange={event => setSearch(event.target.value)}
                />
                <Select
                    allowClear aria-label={text.role} placeholder={text.allRoles}
                    value={filter.role} options={roles} onChange={role => update({ role })}
                />
                <Select
                    allowClear aria-label={text.columns.status} placeholder={text.allStatuses}
                    value={filter.status} options={statuses} onChange={status => update({ status })}
                />
                <Button
                    icon={<ReloadOutlined aria-hidden="true" />} aria-label={text.refresh} title={text.refresh}
                    disabled={query.isFetching || searching} onClick={() => void query.refetch()}
                />
                <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} onClick={() => open({ action: "create" })}>
                    {text.action.create}
                </Button>
            </div>
            {query.error && !searching && (
                <Alert
                    type="error" showIcon title={query.error.message}
                    action={<Button onClick={() => void query.refetch()}>{common.retry}</Button>}
                />
            )}
            {(query.isPending || searching) && (
                <div className="admin-panel users-state" role="status"><Spin />{common.loading}</div>
            )}
            {!searching && data && (data.count === 0 ? (
                <div className="admin-panel users-state">
                    <Empty description={filtered ? text.noMatches : text.noUsers} image={Empty.PRESENTED_IMAGE_SIMPLE}>
                        {filtered && <Button onClick={reset}>{text.reset}</Button>}
                    </Empty>
                </div>
            ) : (
                <div className="admin-panel" aria-busy={query.isFetching}>
                    <UsersTable
                        rows={data.results}
                        adminId={user.id}
                        filter={filter}
                        onSort={order => update({ order, descending: order === filter.order && !filter.descending })}
                        onOpen={open}
                    />
                    <div className="users-pagination">
                        <span>{text.total} {data.count}</span>
                        <Pagination
                            current={filter.page}
                            pageSize={filter.size}
                            total={data.count}
                            pageSizeOptions={[10, 25, 50]}
                            showSizeChanger={data.count > 10 || filter.size !== initialFilter.size}
                            showLessItems
                            size="small"
                            onChange={changePage}
                        />
                    </div>
                </div>
            ))}
            {dialog && (
                <UserDialog
                    adminId={user.id}
                    dialog={dialog}
                    onClose={() => open(null)}
                    onSuccess={() => {
                        open(null);
                        void message.success(text.success[dialog.action]);
                        if (dialog.action === "create") reset();
                    }}
                />
            )}
        </section>
    );
}
