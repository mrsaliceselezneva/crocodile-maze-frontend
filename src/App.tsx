import { lazy, Suspense, useEffect, useRef } from "react";
import { Button, Spin } from "antd";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import { common, errors } from "@/i18n";
import { useSession } from "@/auth/useSession";
import { adminRoutes, allowedPages, destination } from "@/pages/AccountPage/routes";
import CardScene from "@/components/CardScene/CardScene";
import entrance from "@/assets/maze/entrance.png";

const AccountPage = lazy(() => import("@/pages/AccountPage/AccountPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage/LoginPage"));

function Loading() {
    return (
        <CardScene>
            <div className="session-message" role="status"><Spin /> {common.loading}</div>
        </CardScene>
    );
}

export default function App() {
    return (
        <Suspense fallback={<Loading />}>
            <SessionRoutes />
        </Suspense>
    );
}

function SessionRoutes() {
    const { session, signIn, signOut } = useSession();
    const { pathname, search, hash, state } = useLocation();
    const user = session.data?.user;
    const navigate = useNavigate();
    const waitingForApproval = useRef<number | undefined>(undefined);

    useEffect(() => {
        if (user?.role === "STUDENT" && waitingForApproval.current === user.id && pathname === "/profile") {
            void navigate("/", { replace: true });
        }
        waitingForApproval.current = user?.role === "GUEST" ? user.id : undefined;
    }, [user, pathname, navigate]);

    if (session.isPending || (session.isError && session.isFetching)) return <Loading />;
    if (session.isError) {
        return (
            <CardScene imageSrc={entrance}>
                <div className="session-message">
                    <h1>{errors.sessionCheck}</h1>
                    <p role="alert">{session.error.message}</p>
                    <Button type="primary" onClick={() => session.refetch()}>
                        {common.retry}
                    </Button>
                </div>
            </CardScene>
        );
    }

    if (!user) {
        const from = destination(pathname + search + hash);
        return (
            <Routes>
                <Route path="/login" element={<LoginPage key="login" onLogin={signIn} />} />
                <Route path="/register" element={<LoginPage key="register" register onLogin={signIn} />} />
                <Route path="*" element={<Navigate to="/login" state={{ from }} replace />} />
            </Routes>
        );
    }

    const pages = allowedPages(user.role);
    const afterLogin = <Navigate to={destination(state?.from, pages)} replace />;
    return (
        <Routes>
            <Route path="/login" element={afterLogin} />
            <Route path="/register" element={afterLogin} />
            {pages.map(page => (
                <Route key={page.path} path={page.path} element={
                    page.path === "/admin" ? <Navigate to={adminRoutes.users.path} replace /> : <AccountPage
                        page={page}
                        user={user}
                        onLogout={signOut}
                        checking={session.isFetching}
                        onCheck={async () => (await session.refetch()).data?.user.role}
                    />
                } />
            ))}
            <Route path="*" element={<Navigate to={pages[0].path} replace />} />
        </Routes>
    );
}
