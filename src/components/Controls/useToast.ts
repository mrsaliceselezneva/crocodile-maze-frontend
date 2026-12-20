import { createContext, useContext, type ReactNode } from "react";

export type Tone = "success" | "error" | "info";
export type Notify = (message: ReactNode, tone?: Tone) => void;

export const ToastContext = createContext<Notify | null>(null);

export function useToast() {
    const notify = useContext(ToastContext);
    if (!notify) throw new Error("Missing ToastProvider");
    return notify;
}
