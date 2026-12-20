import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { common } from "@/i18n";
import Icon from "./Icon";
import "./Dialog.css";

type Props = {
    title: string;
    className?: string;
    children: ReactNode;
    footer: ReactNode;
    onClose?: () => void;
    busy?: boolean;
    closeOnBackdrop?: boolean;
};

export default function Dialog({
    title, className = "", children, footer, onClose, busy = false, closeOnBackdrop = true,
}: Props) {
    const titleId = useId();
    const ref = useRef<HTMLDialogElement>(null);
    const backdrop = useRef(false);

    useLayoutEffect(() => {
        const dialog = ref.current!;
        dialog.showModal();
        if (window.matchMedia("(pointer: fine)").matches) {
            dialog.querySelector<HTMLInputElement>("input:not([type=hidden]):enabled")?.focus({ preventScroll: true });
        }
        return () => dialog.close();
    }, []);

    const dialog = (
        <dialog
            ref={ref} className={`maze-dialog ${className}`} aria-labelledby={titleId} aria-busy={busy}
            onCancel={event => {
                event.preventDefault();
                if (!busy) onClose?.();
            }}
            onPointerDown={event => { backdrop.current = event.target === event.currentTarget; }}
            onClick={event => {
                if (backdrop.current && event.target === event.currentTarget && closeOnBackdrop && !busy) onClose?.();
            }}
        >
            <header className="maze-dialog__header">
                <h2 id={titleId}>{title}</h2>
                {onClose && <button
                    className="maze-button maze-button--icon maze-button--quiet" type="button"
                    aria-label={common.close} disabled={busy} onClick={onClose}
                >
                    <Icon name="close" />
                </button>}
            </header>
            <div className="maze-dialog__body">{children}</div>
            <footer className="maze-dialog__footer">{footer}</footer>
        </dialog>
    );
    return typeof document === "undefined" ? dialog : createPortal(dialog, document.body);
}
