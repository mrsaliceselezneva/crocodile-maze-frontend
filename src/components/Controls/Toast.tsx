import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { common } from "@/i18n";
import Icon from "./Icon";
import { ToastContext, type Tone, type Notify } from "./useToast";
import "./Toast.css";

type Notice = { id: number; message: ReactNode; tone: Tone };

function Toast({ notice, dismiss }: { notice: Notice; dismiss: (id: number) => void }) {
    const { message, id, tone } = notice;
    const [paused, setPaused] = useState(false);
    useEffect(() => {
        if (paused) return;
        const timer = window.setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4500);
        return () => window.clearTimeout(timer);
    }, [id, tone, dismiss, paused]);

    return (
        <div className="maze-toast" data-tone={tone}
            onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
            <span className="maze-toast__mark"><Icon name={tone === "success" ? "check" : "warning"} /></span>
            <div role={tone === "error" ? "alert" : "status"}>{message}</div>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                onClick={() => dismiss(id)} aria-label={common.close}><Icon name="close" /></button>
        </div>
    );
}

export function ToastProvider({ children }: { children: ReactNode }) {
    const [notices, setNotices] = useState<Notice[]>([]);
    const next = useRef(0);
    const notify = useCallback<Notify>((message, tone = "success") => {
        const notice = { id: next.current++, message, tone };
        setNotices(current => [...current.slice(-2), notice]);
    }, []);
    const dismiss = useCallback((id: number) => setNotices(current => current.filter(item => item.id !== id)), []);

    return (
        <ToastContext.Provider value={notify}>
            {children}
            {createPortal(
                <div className="maze-toasts">
                    {notices.map(notice => <Toast key={notice.id} notice={notice} dismiss={dismiss} />)}
                </div>,
                document.body,
            )}
        </ToastContext.Provider>
    );
}
