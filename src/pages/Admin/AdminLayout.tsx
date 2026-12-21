import { lazy, Suspense } from "react";
import { ToastProvider } from "@/components/Controls/Toast";
import type { User } from "@/api/auth";
import { common } from "@/i18n";
import type { useRegistrationRequests } from "../AccountPage/useRegistrationRequests";
import "./AdminLayout.css";

const UsersPage = lazy(() => import("./users/UsersPage"));
const GroupsPage = lazy(() => import("./groups/GroupsPage"));
const MonstersPage = lazy(() => import("./monsters/MonstersPage"));
const ItemsPage = lazy(() => import("./items/ItemsPage"));

type Props = {
    user: User;
    monsters: boolean;
    groups: boolean;
    requests?: ReturnType<typeof useRegistrationRequests>;
};

export default function AdminLayout({ user, requests, monsters, groups }: Props) {
    return (
        <ToastProvider>
            <div className="admin-content">
                <Suspense fallback={<div className="admin-loading" role="status">{common.loading}</div>}>
                    {requests ? <UsersPage user={user} requests={requests} />
                        : groups ? <GroupsPage userId={user.id} teacher={user.role === "TEACHER"} />
                        : monsters ? <MonstersPage user={user} /> : <ItemsPage user={user} />}
                </Suspense>
            </div>
        </ToastProvider>
    );
}
