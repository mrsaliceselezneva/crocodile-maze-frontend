import { useId, useLayoutEffect, useRef, useState } from "react";

export function usePopover(align: "left" | "right" = "left") {
    const id = useId();
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const popup = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const panel = popup.current;
        const button = trigger.current;
        if (!open || !panel || !button) return;
        panel.showPopover?.();

        function position() {
            if (!panel || !button) return;
            const rect = button.getBoundingClientRect();
            const bottom = window.innerHeight - rect.bottom;
            const above = bottom < panel.scrollHeight + 20 && rect.top > bottom;
            panel.style.minWidth = rect.width + "px";
            panel.style.maxHeight = Math.min(290, Math.max(50, (above ? rect.top : bottom) - 16)) + "px";
            const left = align === "right" ? rect.right - panel.offsetWidth : rect.left;
            panel.style.left = Math.max(8, Math.min(left, window.innerWidth - panel.offsetWidth - 8)) + "px";
            panel.style.top = (above ? rect.top - panel.offsetHeight - 6 : rect.bottom + 6) + "px";
        }

        function dismiss(event: Event) {
            if (event.target instanceof Node && !panel?.contains(event.target) && !button?.contains(event.target)) {
                setOpen(false);
            }
        }

        function escape(event: KeyboardEvent) {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            button?.focus();
        }

        position();
        document.addEventListener("pointerdown", dismiss, true);
        document.addEventListener("focusin", dismiss);
        document.addEventListener("keydown", escape, true);
        window.addEventListener("resize", position);
        window.addEventListener("scroll", position, true);
        return () => {
            document.removeEventListener("pointerdown", dismiss, true);
            document.removeEventListener("focusin", dismiss);
            document.removeEventListener("keydown", escape, true);
            window.removeEventListener("resize", position);
            window.removeEventListener("scroll", position, true);
        };
    }, [open, align]);

    return { trigger, popup, id, open, setOpen };
}
