import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "antd";
import { ControlOutlined } from "@ant-design/icons";
import { Link } from "react-router";
import type { User } from "@/api/auth";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { useAvatarMotion } from "@/components/DiceAvatar/useAvatarMotion";
import { account, admin, errors } from "@/i18n";
import { useAvatarSettings } from "@/stores/avatarSettings";
import CodeforcesHandle from "./CodeforcesHandle";
import { adminRoutes } from "./routes";
import "./AccountMenu.css";

type Props = {
    user: User;
    inAdmin?: boolean;
    checking: boolean;
    onLogout: () => Promise<void>;
    onPin: () => void;
    covered: boolean;
};

export default function AccountMenu({ user, checking, onLogout, onPin, covered, inAdmin }: Props) {
    const [mode, setMode] = useState<"closed" | "preview" | "pinned">("closed");
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState("");
    const profile = useRef<HTMLDivElement>(null);
    const avatar = useRef<HTMLButtonElement>(null);
    const timer = useRef<number | undefined>(undefined);
    const { motion, setMotion, saving, error: settingsError } = useAvatarSettings(user);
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
            onPointerEnter={() => window.clearTimeout(timer.current)}
            onPointerLeave={leave}
        >
            <button
                ref={avatar}
                type="button"
                className="account__avatar"
                aria-label={account.sections.profile}
                aria-haspopup="dialog"
                aria-expanded={visible}
                aria-controls="account-menu"
                onPointerEnter={event => {
                    if (event.pointerType === "mouse" && !covered && mode === "closed") setMode("preview");
                }}
                onClick={visible && mode === "pinned" ? close : pin}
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
                    {user.role === "ADMIN" && !inAdmin && (
                        <Link className="account-menu__admin" to={adminRoutes.users.path} onClick={close}>
                            <ControlOutlined aria-hidden="true" />{admin.enter}
                        </Link>
                    )}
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
                    </div>
                    {settingsError && <p role="alert" className="form-error">{settingsError.message}</p>}
                    {error && <p role="alert" className="form-error">{error}</p>}
                    <Button
                        type="primary"
                        size="large"
                        block
                        className="account-menu__logout"
                        icon={<span className="account-menu__exit-icon" aria-hidden="true" />}
                        disabled={checking}
                        loading={leaving}
                        onClick={signOut}
                    >
                        {leaving ? account.profile.loggingOut : account.profile.logout}
                    </Button>
                </div>
            </div>
        </div>
    );
}
