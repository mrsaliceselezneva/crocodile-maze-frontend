import { lazy, Suspense } from "react";
import { InboxOutlined, ProductOutlined, TeamOutlined } from "@ant-design/icons";
import { App, ConfigProvider, Spin, Tooltip } from "antd";
import { NavLink } from "react-router";
import type { User } from "@/api/auth";
import { admin, common } from "@/i18n";
import { adminRoutes } from "../AccountPage/routes";
import RegistrationRequests from "../AccountPage/RegistrationRequests";
import type { useRegistrationRequests } from "../AccountPage/useRegistrationRequests";
import "./AdminLayout.css";

const UsersPage = lazy(() => import("./users/UsersPage"));
const ItemsPage = lazy(() => import("./items/ItemsPage"));
const links = [
    { ...adminRoutes.users, Icon: TeamOutlined },
    { ...adminRoutes.requests, Icon: InboxOutlined },
    { ...adminRoutes.items, Icon: ProductOutlined },
];

type Props = {
    user: User;
    section: keyof typeof adminRoutes;
    requests: ReturnType<typeof useRegistrationRequests>;
    showNavigation: boolean;
};

export default function AdminLayout({ user, section, requests, showNavigation }: Props) {
    return (
        <ConfigProvider theme={{
            token: {
                fontFamily: '"Maze Sans", system-ui, sans-serif', controlHeight: 38, fontSize: 14,
                colorBgContainer: "#1b201f", colorBgElevated: "#232927", colorBorder: "#414940",
                colorTextPlaceholder: "#969f9b",
                colorBorderSecondary: "#343d39", colorFillAlter: "#222925",
            },
            components: {
                Table: { headerBg: "#242c28", rowHoverBg: "#252f29", headerColor: "#bec7be" },
                Pagination: { itemActiveBg: "#293422" },
            },
        }}>
            <App className="admin-content">
                {showNavigation && (
                    <nav className="requests__tabs admin-links" aria-label={admin.navigation}>
                        {links.map(({ path, Icon, title }) => (
                            <Tooltip key={path} title={title}>
                                <NavLink to={path} aria-label={title}>
                                    <Icon />
                                    {path === adminRoutes.requests.path && !!requests.pendingCount && (
                                        <span className="request-count" title={admin.pending}>{requests.pendingCount}</span>
                                    )}
                                </NavLink>
                            </Tooltip>
                        ))}
                    </nav>
                )}
                <Suspense fallback={<div className="admin-loading" role="status"><Spin /> {common.loading}</div>}>
                    {section === "users" && <UsersPage user={user} />}
                    {section === "requests" && <RegistrationRequests requestsOnly adminId={user.id} requests={requests} />}
                    {section === "items" && <ItemsPage user={user} />}
                </Suspense>
            </App>
        </ConfigProvider>
    );
}
