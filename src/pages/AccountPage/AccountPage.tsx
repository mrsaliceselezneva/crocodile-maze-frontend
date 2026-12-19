import { useEffect, useRef, useState } from "react";
import { HomeOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { NavLink } from "react-router";
import type { User } from "@/api/auth";
import { account, common } from "@/i18n";
import crocodile from "@/assets/auth/crocodile.png";
import entrance from "@/assets/maze/entrance.png";
import passage from "@/assets/account/mazeart.png";
import TorchArt from "@/components/TorchArt/TorchArt";
import AccountMenu from "./AccountMenu";
import RegistrationRequests from "./RegistrationRequests";
import { useRegistrationRequests } from "./useRegistrationRequests";
import { pagesFor, type AccountPageInfo } from "./routes";
import "./AccountPage.css";
import "./icons.css";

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
            <Button type="primary" size="large" loading={checking} onClick={checkStatus}>
                {account.request.checkStatus}
            </Button>
            {checked && !rejected && <p role="status">{account.request.pending}</p>}
        </div>
    );
}

const compactLayout = window.matchMedia(
    "(max-width: 760px), (max-height: 570px), (pointer: coarse) and (max-width: 1024px)",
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
    const showRequests = user.role === "ADMIN" && page.icon === "student";
    const requests = useRegistrationRequests(user, showRequests);
    const count = user.role === "ADMIN" ? requests.pendingCount : 0;
    const badge = count ? <span className="request-count" title={account.requests.title}>{count}</span> : null;
    const { overlay, expanded, setExpanded, toggle, closeOverlay } = useNavigation();
    const links = pagesFor(user.role).filter(item => item.icon);
    const overlayOpen = overlay && expanded && links.length > 0;
    const logo = <img src={crocodile} width={87} alt="" />;
    const image = page.icon === "maze" && user.role === "STUDENT" ? passage : entrance;

    return (
        <div className={overlay ? "account account--overlay" : "account"}>
            <header className="account__header">
                {links.length > 0 ? (
                    <button
                        ref={toggle}
                        className="account-logo"
                        aria-label={expanded ? account.menu.collapse : account.menu.expand}
                        aria-expanded={expanded}
                        aria-controls="sections"
                        onClick={() => setExpanded(open => !open)}
                    >
                        {logo}
                        {!expanded && badge}
                        <span className="account-logo__chevron" aria-hidden="true" />
                    </button>
                ) : <span className="account-logo">{logo}</span>}
                <h1>{page.title}</h1>
                <AccountMenu
                    key={user.id}
                    user={user}
                    checking={checking}
                    onLogout={onLogout}
                    covered={overlayOpen}
                    onPin={closeOverlay}
                />
            </header>
            {overlayOpen && <div className="account__shade" aria-hidden="true" onClick={closeOverlay} />}
            {links.length > 0 && (
                <nav id="sections" className="account__nav" aria-label={account.menu.label} hidden={!expanded}>
                    {links.map(({ path, title, icon }) => (
                        <NavLink key={path} to={path} className="section-link" onClick={closeOverlay}>
                            {icon === "home"
                                ? <HomeOutlined className="account-icon account-icon--home" aria-hidden="true" />
                                : <span className={`account-icon account-icon--${icon}`} aria-hidden="true" />}
                            {title}
                            {icon === "student" && badge}
                        </NavLink>
                    ))}
                </nav>
            )}
            <main className={showRequests ? "account__requests" : "account__stage"} inert={overlayOpen}>
                {showRequests ? (
                    <RegistrationRequests key={user.id} adminId={user.id} requests={requests} />
                ) : (
                    <>
                        <div className="maze-deck">
                            <TorchArt src={image} className="maze-deck__art" />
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
