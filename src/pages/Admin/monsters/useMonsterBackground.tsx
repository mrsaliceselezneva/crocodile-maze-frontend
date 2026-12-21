import { useEffect, useMemo, useState } from "react";
import { monsters } from "@/i18n";
import type { Request, Result } from "./background.worker";

const text = monsters.background;
type Settings = { source: Blob; enabled: boolean; tolerance: number };
type Preview = { request: Request; result: Result; url?: string };

// При редактировании старого монстра сохраняем его картинку до явного выбора.
export function useMonsterBackground(image: Blob | null | undefined, uploaded: boolean, originalUrl: string | null) {
    const source = image?.type === "image/png" ? image : null;
    const [settings, setSettings] = useState<Settings>();
    const [preview, setPreview] = useState<Preview>();
    const manual = settings?.source === source ? settings : undefined;
    const enabled = manual?.enabled ?? uploaded;
    const tolerance = manual?.tolerance ?? 32;
    const request = useMemo(() => source && enabled
        ? { source, tolerance, automatic: !manual } : null, [source, enabled, tolerance, manual]);

    useEffect(() => {
        if (!request) {
            setPreview(undefined);
            return;
        }
        let worker: Worker | undefined;
        const finish = (result: Result) => {
            worker?.terminate();
            const url = result.status === "removed" ? URL.createObjectURL(result.file) : undefined;
            setPreview({ request, result, url });
        };
        // Пока двигают ползунок, не декодируем каждый промежуточный вариант.
        const timer = window.setTimeout(() => {
            try {
                worker = new Worker(new URL("./background.worker.ts", import.meta.url), { type: "module" });
                worker.onmessage = ({ data }: MessageEvent<Result>) => finish(data);
                worker.onerror = () => finish({ status: "failed" });
                worker.postMessage(request);
            } catch {
                finish({ status: "failed" });
            }
        }, request.automatic ? 0 : 140);
        return () => {
            clearTimeout(timer);
            if (worker) {
                worker.onmessage = worker.onerror = null;
                worker.terminate();
            }
        };
    }, [request]);

    useEffect(() => () => {
        if (preview?.url) URL.revokeObjectURL(preview.url);
    }, [preview]);

    const current = request && preview?.request.source === source ? preview : undefined;
    const pending = !!request && current?.request !== request;
    const result = current?.result;
    const status = pending ? "processing" : result?.status;
    const applied = result?.status === "removed";
    const url = current?.url ?? originalUrl;
    const checked = enabled && (pending || applied || (!!manual && (status === "empty" || status === "complex")));
    const controls = source && <div className="monster-background">
        {url && <div className="monster-background__sample" aria-hidden="true">
            <img className="monster-motion" src={url} alt="" />
        </div>}
        {status !== "transparent" && <>
            <label>
                <input type="checkbox" checked={checked}
                    onChange={event => setSettings({ source, enabled: event.target.checked, tolerance })} />
                {text.remove}
            </label>
            {checked && <label className="monster-background__range">
                {text.tolerance}
                <input type="range" min="1" max="100" value={tolerance}
                    onChange={event => setSettings({ source, enabled: true, tolerance: event.target.valueAsNumber })} />
                <span aria-hidden="true">{tolerance}</span>
            </label>}
        </>}
        <small role="status">{status === "complex" && manual ? text.increase : text[status ?? "hint"]}</small>
    </div>;
    return { controls, pending, file: applied ? result.file : undefined, url };
}
