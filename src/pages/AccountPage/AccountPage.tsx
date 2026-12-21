import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import "@/components/Controls/Controls.css";
import type { User } from "@/api/auth";
import { account, common, mazes } from "@/i18n";
import crocodile from "@/assets/auth/crocodile.png";
import entrance from "@/assets/maze/entrance.png";
import TorchArt from "@/components/TorchArt/TorchArt";
import Rewards from "../Game/Rewards";
import { invitationsQuery } from "../Game/invitationQuery";
import AccountMenu from "./AccountMenu";
import SectionDeck from "./SectionDeck";
import { useRegistrationRequests } from "./useRegistrationRequests";
import { pagesFor, type AccountPageInfo } from "./routes";
import "./AccountPage.css";
import "./RegistrationRequests.css";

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
    const groups = manager && page.icon === "team";
    const studentGame = user.role === "STUDENT" && page.path === "/game";
    const [params] = useSearchParams();
    const run = studentGame ? Number(params.get("run")) : 0;
    const management = users || items || monsters || groups || manageMazes;
    const home = page.path === "/" && !guest;
    const backpack = page.path === "/backpack";
    const requests = useRegistrationRequests(user, users);
    const invitations = useQuery({ ...invitationsQuery(useQueryClient(), user.id), enabled: user.role === "STUDENT" });
    const count = user.role === "ADMIN" ? requests.pendingCount : user.role === "STUDENT" ? invitations.data?.length : 0;
    const { overlay, expanded, setExpanded, toggle, closeOverlay } = useNavigation();
    const links = pagesFor(user.role).filter(item => item.icon);
    const overlayOpen = overlay && expanded && links.length > 0;

    return (
        <div className={overlay ? "account account--overlay" : "account"}>
            <header className="account__header">
                <span className="account-logo"><img src={crocodile} width={87} alt="" draggable={false} /></span>
                {links.length > 0 && (
                    <SectionDeck
                        links={links}
                        current={page}
                        expanded={expanded}
                        toggleRef={toggle}
                        onToggle={() => setExpanded(open => !open)}
                        onSelect={closeOverlay}
                        pendingCount={count ?? 0}
                        pendingSection={user.role === "STUDENT" ? "maze" : "users"}
                    />
                )}
                {manageMazes ? <div ref={setMazeHeader} className="maze-heading" /> : <h1>{page.title}</h1>}
                {user.role === "STUDENT" && <Rewards key={`balance-${user.id}`} userId={user.id} covered={overlayOpen}
                    assignmentId={Number.isSafeInteger(run) && run > 0 ? run : undefined} />}
                <AccountMenu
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
            <main className={backpack ? "account__inventory" : management || studentGame || home ? "account__requests" : "account__stage"} inert={overlayOpen}>
                {home ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <Posts key={user.id} user={user} />
                    </Suspense>
                ) : manageMazes ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        {mazeHeader && <MazesPage key={user.role + user.id} userId={user.id} header={mazeHeader} dirty={unsavedMaze} />}
                    </Suspense>
                ) : studentGame ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <GamePage key={user.id} userId={user.id} />
                    </Suspense>
                ) : backpack ? (
                    <Suspense fallback={<p role="status">{common.loading}</p>}>
                        <InventoryPage key={user.id} userId={user.id} />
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
                        {guest
                            ? <GuestRequest user={user} checking={checking} onCheck={onCheck} />
                            : <p className="opening-soon">{common.comingSoon}</p>}
                    </>
                )}
            </main>
        </div>
    );
}
