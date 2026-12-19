import { useEffect, useRef, useState } from "react";
import { Button } from "antd";
import { account, errors } from "@/i18n";
import "./AccountMenu.css";

type Props = {
    username: string;
    checking: boolean;
    onLogout: () => Promise<void>;
    onPin: () => void;
    covered: boolean;
};

export default function AccountMenu({ username, checking, onLogout, onPin, covered }: Props) {
    const [mode, setMode] = useState<"closed" | "preview" | "pinned">("closed");
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState("");
    const avatar = useRef<HTMLButtonElement>(null);
    const timer = useRef<number | undefined>(undefined);
    const visible = mode !== "closed" && !covered;

    function cancelHide() {
        window.clearTimeout(timer.current);
    }

    useEffect(() => () => window.clearTimeout(timer.current), []);

    function leave() {
        if (mode !== "preview") return;
        // Даём курсору пересечь зазор между кубиком и профилем.
        timer.current = window.setTimeout(() => {
            setMode(current => current === "preview" ? "closed" : current);
        }, 180);
    }

    function pin() {
        cancelHide();
        onPin();
        setMode("pinned");
    }

    function close() {
        cancelHide();
        setMode("closed");
        setError("");
        avatar.current?.focus({ preventScroll: true });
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
            className="account-profile"
            onPointerEnter={cancelHide}
            onPointerLeave={leave}
            onKeyDown={event => {
                if (event.key === "Escape" && mode === "preview") close();
            }}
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
                onClick={pin}
            />
            <div id="account-menu" className="account-menu" role="dialog" hidden={!visible} aria-labelledby="account-title">
                <h2 id="account-title">{account.sections.profile}</h2>
                <button className="account-menu__close" aria-label={account.profile.close} onClick={close} />
                <div className="account-menu__identity">
                    <span className="account-menu__avatar" aria-hidden="true" />
                    <div>
                        <span>{account.profile.codeforces}</span>
                        <strong>{username}</strong>
                    </div>
                </div>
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
    );
}
