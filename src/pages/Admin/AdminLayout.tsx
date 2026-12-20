import { lazy, Suspense } from "react";
import { App, ConfigProvider, Spin } from "antd";
import type { User } from "@/api/auth";
import { common } from "@/i18n";
import type { useRegistrationRequests } from "../AccountPage/useRegistrationRequests";
import "./AdminLayout.css";

const UsersPage = lazy(() => import("./users/UsersPage"));
const ItemsPage = lazy(() => import("./items/ItemsPage"));

type Props = {
    user: User;
    requests?: ReturnType<typeof useRegistrationRequests>;
};

export default function AdminLayout({ user, requests }: Props) {
    return (
        <ConfigProvider theme={{
            token: {
                fontFamily: '"Maze Sans", system-ui, sans-serif', controlHeight: 38, fontSize: 14,
                colorBgContainer: "#1b201f", colorBgElevated: "#232927", colorBorder: "#414940",
                colorTextPlaceholder: "#969f9b",
                colorBorderSecondary: "#343d39", colorFillAlter: "#222925",
            },
            components: {
                Pagination: { itemActiveBg: "#293422" },
            },
        }}>
            <App className="admin-content">
                <Suspense fallback={<div className="admin-loading" role="status"><Spin /> {common.loading}</div>}>
                    {requests ? <UsersPage user={user} requests={requests} /> : <ItemsPage user={user} />}
                </Suspense>
            </App>
        </ConfigProvider>
    );
}
