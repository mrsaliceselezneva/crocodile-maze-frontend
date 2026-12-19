import { useLayoutEffect, useRef, useState } from "react";
import entrance from "@/assets/maze/entrance.png";
import mazeArt from "@/assets/account/mazeart.png";
import "./TorchArt.css";

type Props = { src: string; className?: string; alt?: string };
type Flame = { x: number; top: number; base: number; radius: number; lean: number };

// В координатах оригиналов. Нижняя граница проходит над чашей факела.
const flames: Record<string, Flame> = {
    [entrance]: { x: 320, top: 87, base: 145, radius: 16, lean: 2 },
    [mazeArt]: { x: 329, top: 97, base: 148, radius: 13, lean: 2 },
};

function animateFlame(ctx: CanvasRenderingContext2D, { x, top, base, radius, lean }: Flame) {
    // Читаем один раз только участок с огнём. Бережём исходный рисунок штрихов.
    const left = x - radius;
    const frame = ctx.getImageData(left, top, radius * 2, base - top);
    const original = frame.data.slice();
    const { width, height, data } = frame;

    function draw(t: number) {
        data.set(original);
        for (let y = 0; y < height; y++) {
            // Две волны поднимаются с разной скоростью. У основания сдвиг исчезает.
            const h = 1 - y / height;
            const wave = Math.sin(4.2 * t - 4 * h) + 0.48 * Math.sin(8.7 * t - 10 * h);
            const sway = height * 0.039 * wave * h * Math.min(1, y / 6);
            const glow = 0.08 * Math.sin(8 * t - 5 * h) + 0.04 * Math.sin(15.7 * t - 8 * h);
            const center = radius + lean * h;
            const spread = radius * (1 - 0.65 * h);

            for (let i = 1; i < width - 1; i++) {
                const mask = Math.min(1, (spread - Math.abs(i - center)) / (radius / 4));
                if (mask <= 0) continue;
                const src = i - mask * sway;
                const a = Math.floor(src);
                const offset = (y * width + a) * 4;
                const pixel = (y * width + i) * 4;
                // Если ни пламени, ни его края здесь нет, оставляем камень на месте.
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
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let animation = 0;
    let last = 0;
    function tick(time: number) {
        if (time - last >= 32) {
            draw(time / 1000);
            last = time;
        }
        animation = requestAnimationFrame(tick);
    }
    function update() {
        cancelAnimationFrame(animation);
        if (reduced.matches) {
            frame.data.set(original);
            ctx.putImageData(frame, left, top);
        } else if (visible) {
            animation = requestAnimationFrame(tick);
        }
    }
    const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
    });
    observer.observe(ctx.canvas);
    reduced.addEventListener("change", update);
    return () => {
        observer.disconnect();
        reduced.removeEventListener("change", update);
        cancelAnimationFrame(animation);
    };
}

export default function TorchArt({ src, className = "", alt = "" }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [image, setImage] = useState<HTMLImageElement | null>();
    const flame = flames[src];
    const classes = `torch-art ${className}`;

    useLayoutEffect(() => {
        if (!image || !canvas.current) return;
        const ctx = canvas.current.getContext("2d");
        if (!ctx) {
            setImage(null);
            return;
        }
        ctx.drawImage(image, 0, 0);
        return animateFlame(ctx, flame);
    }, [image, flame]);

    if (!flame || image?.getAttribute("src") !== src) {
        const animate = flame && image !== null && "IntersectionObserver" in window;
        return (
            <img src={src} className={classes} alt={alt}
                onLoad={animate ? event => setImage(event.currentTarget) : undefined}
            />
        );
    }
    return (
        <canvas
            ref={canvas}
            className={classes}
            width={image.naturalWidth}
            height={image.naturalHeight}
            role={alt ? "img" : undefined}
            aria-label={alt || undefined}
            aria-hidden={!alt}
        />
    );
}
