import { lazy, Suspense } from "react";
import { ToastProvider } from "@/components/Controls/Toast";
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
        <ToastProvider>
            <div className="admin-content">
                <Suspense fallback={<div className="admin-loading" role="status">{common.loading}</div>}>
                    {requests ? <UsersPage user={user} requests={requests} /> : <ItemsPage user={user} />}
                </Suspense>
            </div>
        </ToastProvider>
    );
}
