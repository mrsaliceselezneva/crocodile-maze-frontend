import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@/api/auth";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { useAvatarMotion } from "@/components/DiceAvatar/useAvatarMotion";
import { account, errors } from "@/i18n";
import { useAvatarSettings } from "@/stores/avatarSettings";
import Rewards from "../Game/Rewards";
import { useRewards } from "../Game/useRewards";
import StudentGrowth from "../Game/StudentGrowth";
import CodeforcesHandle from "./CodeforcesHandle";
import CodeforcesStatus from "./CodeforcesStatus";
import NewYear from "./NewYear";
import "./AccountMenu.css";

type Props = {
    user: Pick<User, "id" | "username" | "role" | "avatar" | "avatar_settings">;
    checking: boolean;
    onLogout: () => Promise<void>;
    onPin: () => void;
    covered: boolean;
    showBalance: boolean;
    assignmentId?: number;
};

export default function AccountMenu({ user, checking, onLogout, onPin, covered, showBalance, assignmentId }: Props) {
    const player = user.role !== "GUEST";
    const balance = useRewards(user.id, player);
    const [mode, setMode] = useState<"closed" | "preview" | "pinned">("closed");
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState("");
    const profile = useRef<HTMLDivElement>(null);
    const avatar = useRef<HTMLButtonElement>(null);
    const timer = useRef<number | undefined>(undefined);
    const { motion, setMotion, saving, error: settingsError, newYear, toggleNewYear } = useAvatarSettings(user);
    const motionRef = useAvatarMotion(motion);
    const visible = mode !== "closed" && !covered;

    const close = useCallback(() => {
        window.clearTimeout(timer.current);
        setMode("closed");
        setError("");
    }, []);

    useEffect(() => {
        if (!visible) return;

        function dismissOutside(event: Event) {
            if (event.target instanceof Node && !profile.current?.contains(event.target)) close();
        }

        function escape(event: KeyboardEvent) {
            if (event.key !== "Escape") return;
            if (profile.current?.contains(document.activeElement)) avatar.current?.focus({ preventScroll: true });
            close();
        }

        document.addEventListener("pointerdown", dismissOutside, true);
        document.addEventListener("focusin", dismissOutside);
        document.addEventListener("keydown", escape);
        return () => {
            window.clearTimeout(timer.current);
            document.removeEventListener("pointerdown", dismissOutside, true);
            document.removeEventListener("focusin", dismissOutside);
            document.removeEventListener("keydown", escape);
        };
    }, [visible, close]);

    function leave() {
        if (mode === "preview") timer.current = window.setTimeout(close, 180);
    }

    function pin() {
        window.clearTimeout(timer.current);
        onPin();
        setMode("pinned");
    }

    const toggle = visible && mode === "pinned" ? close : pin;

    function openBalance() {
        // При раскрытии кнопку баланса заменяет ссылка на профиль.
        if (profile.current?.contains(document.activeElement)) avatar.current?.focus({ preventScroll: true });
        pin();
    }

    async function signOut() {
        pin();
        setError("");
        setLeaving(true);
        try {
            await onLogout();
        } catch {
            setError(errors.sessionNotClosed);
        } finally {
            setLeaving(false);
        }
    }

    return (
        <div
            ref={profile}
            className="account-profile"
            onPointerEnter={event => {
                window.clearTimeout(timer.current);
                if (event.pointerType === "mouse" && !covered && mode === "closed") setMode("preview");
            }}
            onPointerLeave={leave}
        >
            {newYear && <NewYear />}
            {player && showBalance && <Rewards info={balance} trigger={{ expanded: visible, disabled: covered, toggle: openBalance }} />}
            <button
                ref={avatar}
                type="button"
                className="account__avatar"
                aria-label={account.sections.profile}
                aria-haspopup="dialog"
                aria-expanded={visible}
                aria-controls="account-menu"
                onClick={toggle}
            >
                <DiceAvatar avatar={user.avatar} motionRef={motionRef} />
            </button>
            <div
                id="account-menu"
                className="account-menu"
                role="dialog"
                aria-label={account.sections.profile}
                hidden={!visible}
            >
                <div className="account-menu__identity">
                    <span>{account.profile.codeforces}</span>
                    <strong><CodeforcesHandle username={user.username} /></strong>
                </div>
                <div className="account-menu__body">
                    {visible && player && <>
                        <CodeforcesStatus userId={user.id} username={user.username} />
                        <Rewards info={balance} />
                        <StudentGrowth key={assignmentId} userId={user.id} assignmentId={assignmentId} />
                    </>}
                    <div className="account-menu__motion">
                        {(["followCursor", "idleAnimation"] as const).map(field => (
                            <label key={field}>
                                <input
                                    type="checkbox"
                                    checked={motion[field]}
                                    disabled={saving || leaving}
                                    onChange={event => setMotion(field, event.target.checked)}
                                />
                                {account.profile[field]}
                            </label>
                        ))}
                        <button type="button" className="account-menu__new-year" aria-pressed={newYear}
                            disabled={leaving} onClick={toggleNewYear}>
                            {account.profile.newYear}
                        </button>
                    </div>
                    {settingsError && <p role="alert" className="form-error">{settingsError.message}</p>}
                    {error && <p role="alert" className="form-error">{error}</p>}
                    <button type="button" className="maze-button maze-button--primary account-menu__logout"
                        disabled={checking || leaving} onClick={signOut}>
                        <span className="account-menu__exit-icon" aria-hidden="true" />
                        {leaving ? account.profile.loggingOut : account.profile.logout}
                    </button>
                </div>
            </div>
        </div>
    );
}
