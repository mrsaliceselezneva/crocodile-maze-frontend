import { removeBackground } from "./removeBackground";

export type Request = { source: Blob; tolerance: number; automatic: boolean };
export type Result =
    | { status: "removed"; file: File }
    | { status: "complex" | "transparent" | "empty" | "failed" | "large" };

async function convert({ source, tolerance, automatic }: Request): Promise<Result> {
    const bitmap = await createImageBitmap(source);
    const { width, height } = bitmap;
    if (Math.max(width, height) > 4096) {
        bitmap.close();
        return { status: "failed" };
    }
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    try {
        if (!ctx) return { status: "failed" };
        ctx.drawImage(bitmap, 0, 0);
    } finally {
        bitmap.close();
    }

    const frame = ctx.getImageData(0, 0, width, height);
    const status = removeBackground(frame.data, width, height, tolerance, automatic);
    if (status !== "removed") return { status };
    ctx.putImageData(frame, 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    if (blob.size > 5 * 1024 * 1024) return { status: "large" };
    const name = source instanceof File ? source.name : "monster.png";
    return { status, file: new File([blob], name, { type: blob.type }) };
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
    try {
        self.postMessage(await convert(data));
    } catch {
        self.postMessage({ status: "failed" });
    }
};
