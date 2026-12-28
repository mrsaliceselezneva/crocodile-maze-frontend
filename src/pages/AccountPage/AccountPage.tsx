import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import "@/components/Controls/Controls.css";
import type { User } from "@/api/auth";
import { account, common, mazes } from "@/i18n";
import entrance from "@/assets/maze/entrance.png";
import TorchArt from "@/components/TorchArt/TorchArt";
import { invitationsQuery } from "../Game/invitationQuery";
import { unreadQuery } from "../Posts/unreadQuery";
import PostNotice from "../Posts/PostNotice";
import AccountLogo from "./AccountLogo";
import AccountMenu from "./AccountMenu";
import SectionDeck from "./SectionDeck";
import { useRegistrationRequests } from "./useRegistrationRequests";
import { gamePath, pagesFor, routeId, type AccountPageInfo } from "./routes";
import "./AccountPage.css";
import "./RegistrationRequests.css";

const Dragon = lazy(() => import("../Posts/Dragon"));
const Posts = lazy(() => import("../Posts/Posts"));
const MazesPage = lazy(() => import("../Admin/mazes/MazesPage"));
const GamePage = lazy(() => import("../Game/GamePage"));
const InventoryPage = lazy(() => import("../Inventory/InventoryPage"));
const AdminLayout = lazy(() => import("../Admin/AdminLayout"));

type Props = {
    page: AccountPageInfo;
    user: User;
    onLogout: () => Promise<void>;
    checking: boolean;
    onCheck: () => Promise<User["role"] | undefined>;
};

function GuestRequest({ user, checking, onCheck }: Pick<Props, "user" | "checking" | "onCheck">) {
    const [checked, setChecked] = useState(false);
    const rejected = user.registration_status === "REJECTED";

    async function checkStatus() {
        setChecked(false);
        setChecked(await onCheck() === "GUEST");
    }

    return (
        <div className="pending-request">
            <h2 aria-live="polite">{rejected ? account.request.rejected : account.request.title}</h2>
            <p>{rejected ? account.request.rejectedDescription : account.request.description}</p>
            <button type="button" className="maze-button maze-button--accent" disabled={checking} onClick={checkStatus}>
                {account.request.checkStatus}
            </button>
            {checked && !rejected && <p role="status">{account.request.pending}</p>}
        </div>
    );
}

const compactLayout = window.matchMedia(
    "(max-width: 760px), (max-height: 620px), (pointer: coarse) and (max-width: 1024px)",
);

function useNavigation() {
    const [overlay, setOverlay] = useState(compactLayout.matches);
    const [expanded, setExpanded] = useState(!compactLayout.matches);
    const toggle = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        function resize(event: MediaQueryListEvent) {
            setOverlay(event.matches);
            setExpanded(!event.matches);
        }
        compactLayout.addEventListener("change", resize);
        return () => compactLayout.removeEventListener("change", resize);
    }, []);

    useEffect(() => {
        if (!overlay || !expanded) return;
        function dismiss(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setExpanded(false);
                toggle.current?.focus();
            }
        }
        document.addEventListener("keydown", dismiss);
        return () => document.removeEventListener("keydown", dismiss);
    }, [overlay, expanded]);

    function closeOverlay() {
        if (overlay) setExpanded(false);
    }

    return { overlay, expanded, setExpanded, toggle, closeOverlay };
}

export default function AccountPage({ page, user, onLogout, checking, onCheck }: Props) {
    const guest = user.role === "GUEST";
    const users = user.role === "ADMIN" && page.icon === "users";
    const items = user.role === "ADMIN" && page.icon === "catalog";
    const monsters = user.role === "ADMIN" && page.icon === "monster";
    const manager = user.role === "ADMIN" || user.role === "TEACHER";
    const manageMazes = manager && page.path === "/game";
    const [mazeHeader, setMazeHeader] = useState<HTMLDivElement | null>(null);
    const unsavedMaze = useRef(false);
    const playPath = gamePath(user.role);
    const [params] = useSearchParams();
    const assignmentId = page.path === playPath ? routeId(params.get("run")) : undefined;
    const playing = page.path === playPath && (!manager || !!assignmentId);
    const groups = manager && page.icon === "team" && !playing;
    const groupId = manager && assignmentId ? routeId(params.get("group")) : undefined;
    const management = users || items || monsters || groups || manageMazes;
    const home = page.path === "/" && !guest;
    const backpack = page.path === "/backpack";
    const requests = useRegistrationRequests(user, users);
    const client = useQueryClient();
    const location = useLocation();
    const invitations = useQuery({ ...invitationsQuery(client, user.id), enabled: user.role === "STUDENT" });
    const notifications = useQuery({ ...unreadQuery(client, user.id), enabled: !guest });
    const unread = guest ? undefined : notifications.data;
    const latest = unread?.latest;
    const count = user.role === "ADMIN" ? requests.pendingCount : user.role === "STUDENT" ? invitations.data?.length : 0;
    const { overlay, expanded, setExpanded, toggle, closeOverlay } = useNavigation();
    const links = pagesFor(user.role).filter(item => item.icon);
    const overlayOpen = overlay && expanded && links.length > 0;

    return (
        <div className={overlay ? "account account--overlay" : "account"}>
            <header className="account__header">
                {links.length > 0 && (
                    <SectionDeck
                        links={links}
                        current={page}
                        expanded={expanded}
                        toggleRef={toggle}
                        onToggle={() => setExpanded(open => !open)}
                        onSelect={closeOverlay}
                        assignmentId={assignmentId}
                        groupId={groupId}
                        pendingCount={count ?? 0}
                        pendingSection={user.role === "STUDENT" ? "maze" : "users"}
                        unreadPosts={unread?.ids.length}
                        latestTitle={latest?.title}
                        postTarget={latest ? { id: latest.id, page: latest.page } : undefined}
                    />
                )}
                <AccountLogo role={user.role} onOpen={closeOverlay} />
                {manageMazes ? <div ref={setMazeHeader} className="maze-heading" />
                    : <h1>{playing ? account.sections.maze : page.title}</h1>}
                <AccountMenu
                    assignmentId={assignmentId}
                    showBalance={!management}
                    key={user.id}
                    user={user}
                    checking={checking}
                    onLogout={async () => {
                        if (unsavedMaze.current && !window.confirm(mazes.leave)) return;
                        await onLogout();
                    }}
                    covered={overlayOpen}
                    onPin={closeOverlay}
                />
            </header>
            {overlayOpen && <div className="account__shade" aria-hidden="true" onClick={closeOverlay} />}
            {latest && !home && !assignmentId && !manageMazes &&
                <PostNotice key={user.id + "/" + latest.id} userId={user.id} latest={latest} covered={overlayOpen} />}
            <main className={backpack ? "account__inventory" : management || playing || home ? "account__requests" : "account__stage"} inert={overlayOpen}>
                {page.path === "/dragon" ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <Dragon key={user.id} userId={user.id} />
                    </Suspense>
                ) : home ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <Posts key={user.id + "/" + location.key} user={user} unread={unread}
                            target={location.state?.postTarget} covered={overlayOpen} />
                    </Suspense>
                ) : manageMazes ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        {mazeHeader && <MazesPage key={user.role + user.id} userId={user.id} header={mazeHeader} dirty={unsavedMaze} />}
                    </Suspense>
                ) : playing ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <GamePage key={user.id} userId={user.id} personal={manager} />
                    </Suspense>
                ) : backpack && playPath ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <InventoryPage key={user.id} userId={user.id} gamePath={playPath} />
                    </Suspense>
                ) : management ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <AdminLayout key={user.id} user={user} requests={users ? requests : undefined}
                            monsters={monsters} groups={groups} />
                    </Suspense>
                ) : (
                    <>
                        <div className="maze-deck">
                            <TorchArt src={entrance} className="maze-deck__art" />
                        </div>
                        <GuestRequest user={user} checking={checking} onCheck={onCheck} />
                    </>
                )}
            </main>
        </div>
    );
}
