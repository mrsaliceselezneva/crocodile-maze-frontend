import { useState } from "react";
import {
    ClearOutlined, LeftOutlined, PlusOutlined, ReloadOutlined, RightOutlined, SearchOutlined,
} from "@ant-design/icons";
import { App, Button, Input, Select, Tooltip } from "antd";
import type { User } from "@/api/auth";
import { account, common, adminUsers as text } from "@/i18n";
import StudentTabs from "../../AccountPage/StudentTabs";
import RegistrationRequests from "../../AccountPage/RegistrationRequests";
import { useRegistrationDecision, type useRegistrationRequests } from "../../AccountPage/useRegistrationRequests";
import { readUserFilter } from "../listFilters";
import { optionsFor } from "../options";
import { useAdminList } from "../useAdminList";
import UserDialog from "./UserDialog";
import UsersTable from "./UsersTable";
import { initialFilter, readAdminUser, userParams, type UserDialogState } from "./users";
import "./UsersPage.css";

const roles = optionsFor(text.roles);
const labels = account.requests;
type Props = { user: User; requests: ReturnType<typeof useRegistrationRequests> };

export default function UsersPage({ user, requests }: Props) {
    const { message } = App.useApp();
    const [dialog, open] = useState<UserDialogState | null>(null);
    const decision = useRegistrationDecision(user.id);
    const tab = requests.filter.status;
    const users = tab === "APPROVED";
    const list = useAdminList(user.id, "users", readUserFilter, userParams, readAdminUser, users);
    const { filter, update, top, reset } = list;
    const { query, searching, setSearch } = users ? list : requests;
    const { page, search } = users ? filter : requests.filter;
    const data = list.query.data;
    const pages = users ? Math.ceil((data?.count ?? 0) / filter.size) : requests.pages;
    const filtered = !!(search || filter.role);
    const canReset = filtered || filter.order !== initialFilter.order || filter.descending !== initialFilter.descending;

    function changePage(next: number) {
        if (users) list.changePage(next, filter.size);
        else {
            requests.changePage(next);
            top.current?.scrollIntoView({ block: "start" });
        }
    }

    return (
        <section className="requests admin-users" ref={top} aria-label={account.sections.students}>
            <div className="requests__tools">
                <StudentTabs value={tab} onChange={next => {
                    if (next === tab) return;
                    requests.changeTab(next);
                    decision.reset();
                }} />
                <Input type="search" allowClear maxLength={301} aria-label={labels.search} placeholder={labels.search}
                    prefix={<SearchOutlined aria-hidden="true" />} value={search}
                    onChange={event => setSearch(event.target.value)} />
                <Button aria-label={labels.refresh} title={labels.refresh} icon={<ReloadOutlined />}
                    disabled={query.isFetching || decision.isPending || searching} onClick={() => void query.refetch()} />
            </div>
            <div id="students-panel" className="requests__panel" role="tabpanel" aria-busy={query.isFetching} aria-labelledby={`students-${tab}`}>
                {users && (
                    <div className="users-filters" role="group" aria-label={text.toolbar}>
                        <Select allowClear aria-label={text.columns.role} placeholder={text.allRoles}
                            value={filter.role} options={roles} onChange={role => update({ role })} />
                        {canReset && (
                            <Tooltip title={text.reset}>
                                <Button icon={<ClearOutlined />} aria-label={text.reset} onClick={reset} />
                            </Tooltip>
                        )}
                        <Button type="primary" icon={<PlusOutlined aria-hidden="true" />} onClick={() => open({ action: "create" })}>
                            {text.action.create}
                        </Button>
                    </div>
                )}
                {query.error && !searching && (
                    <p className="requests__error" role="alert">
                        {query.error.message}
                        <Button disabled={query.isFetching} onClick={() => void query.refetch()}>{common.retry}</Button>
                    </p>
                )}
                {(query.isPending || searching) && <p className="requests__empty" role="status">{common.loading}</p>}
                {!searching && !users && <RegistrationRequests requests={requests} decision={decision} />}
                {!searching && users && data && (data.count === 0 ? (
                    <p className="requests__empty" role="status">{filtered ? text.noMatches : text.noUsers}</p>
                ) : (
                    <UsersTable
                        rows={data.results} adminId={user.id} onOpen={open}
                        order={filter.order} descending={filter.descending}
                        onSort={order => update({ order, descending: filter.order === order && !filter.descending })}
                    />
                ))}
                {!searching && (pages > 1 || (users && data && data.count > 10)) && (
                    <nav className="requests__pages" aria-label={labels.pagination}>
                        <Button aria-label={labels.previous} icon={<LeftOutlined />} disabled={page <= 1}
                            onClick={() => changePage(page - 1)} />
                        <span aria-live="polite">{page} / {pages}</span>
                        <Button aria-label={labels.next} icon={<RightOutlined />} disabled={page >= pages}
                            onClick={() => changePage(page + 1)} />
                        {users && <Select aria-label={text.pageSize} value={filter.size}
                            options={[10, 25, 50].map(value => ({ value, label: value }))}
                            onChange={size => list.changePage(1, size)} />}
                    </nav>
                )}
            </div>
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
