export type Torch = { x: number; top: number; base: number; radius: number };

// Обновляем только огонь над чашей. Волны распространяются от основания к кончику.
export function prepareTorch(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
    { x, top, base, radius }: Torch) {
    ctx.drawImage(image, 0, 0);
    const left = x - radius;
    const frame = ctx.getImageData(left, top, radius * 2, base - top);
    const original = frame.data.slice();
    const { width, height, data } = frame;

    return (time: number) => {
        const t = time + x * 0.13 + base;
        data.set(original);
        for (let y = 0; y < height; y++) {
            const h = 1 - y / height;
            const wave = Math.sin(4.2 * t - 4 * h) + 0.48 * Math.sin(8.7 * t - 10 * h);
            const sway = height * 0.075 * wave * h * Math.min(1, y / 6);
            const glow = 0.11 * Math.sin(8 * t - 5 * h) + 0.05 * Math.sin(15.7 * t - 8 * h);
            const spread = radius * (1 - 0.28 * h);

            for (let i = 1; i < width - 1; i++) {
                const mask = Math.min(1, (spread - Math.abs(i - radius)) / (radius / 3));
                if (mask <= 0) continue;
                const src = Math.max(0, Math.min(width - 2, i - mask * sway));
                const a = Math.floor(src);
                const offset = (y * width + a) * 4;
                const pixel = (y * width + i) * 4;
                if (Math.max(original[pixel], original[offset], original[offset + 4]) < 140) continue;
                const brightness = 1 + glow * mask * Math.min(1, h * 5);
                for (let c = 0; c < 3; c++) {
                    const value = original[offset + c];
                    const next = original[offset + c + 4];
                    data[pixel + c] = (value + (next - value) * (src - a)) * brightness;
                }
            }
        }
        ctx.putImageData(frame, left, top);
    };
}
