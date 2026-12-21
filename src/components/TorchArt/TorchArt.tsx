import { useLayoutEffect, useRef, useState } from "react";
import entrance from "@/assets/maze/entrance.png";
import mazeArt from "@/assets/account/mazeart.png";
import left from "@/assets/maze/left.png";
import right from "@/assets/maze/right.png";
import straight from "@/assets/maze/straight.png";
import leftUp from "@/assets/maze/left-straight.png";
import rightUp from "@/assets/maze/straight-right.png";
import campfire from "@/assets/maze/campfire.png";
import merchant from "@/assets/maze/merchant.png";
import { prepareForeground } from "./foreground";
import { prepareTorch, type Torch } from "./wall";
import "./TorchArt.css";

type Props = { src: string; className?: string; alt?: string };

// Координаты пламени на исходных иллюстрациях. В остальных комнатах факелов нет.
const torches: Record<string, Torch> = {
    [entrance]: { x: 320, top: 87, base: 145, radius: 16 },
    [mazeArt]: { x: 329, top: 97, base: 148, radius: 13 },
    [left]: { x: 316, top: 99, base: 158, radius: 16 },
    [right]: { x: 37, top: 106, base: 167, radius: 16 },
    [straight]: { x: 316, top: 85, base: 145, radius: 16 },
    [leftUp]: { x: 321, top: 86, base: 141, radius: 16 },
    [rightUp]: { x: 36, top: 78, base: 134, radius: 16 },
};

function play(canvas: HTMLCanvasElement, image: HTMLImageElement, src: string) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const draw = torches[src] ? prepareTorch(ctx, image, torches[src])
        : prepareForeground(ctx, image, src === merchant);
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
    const update = () => {
        cancelAnimationFrame(animation);
        if (reduced.matches) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const height = canvas.width * image.naturalHeight / image.naturalWidth;
            ctx.drawImage(image, 0, canvas.height - height, canvas.width, height);
        } else if (visible && !document.hidden) {
            animation = requestAnimationFrame(tick);
        }
    };
    const observer = new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        update();
    });
    observer.observe(canvas);
    reduced.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
        observer.takeRecords();
        observer.disconnect();
        reduced.removeEventListener("change", update);
        document.removeEventListener("visibilitychange", update);
        cancelAnimationFrame(animation);
    };
}

export default function TorchArt({ src, className = "", alt = "" }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [image, setImage] = useState<HTMLImageElement | null>();
    const animated = torches[src] || src === merchant || src === campfire;
    const classes = animated ? `torch-art ${className}` : className;
    useLayoutEffect(() => {
        if (!image || !canvas.current) return;
        const stop = play(canvas.current, image, src);
        if (!stop) setImage(null);
        return stop;
    }, [image, src]);

    if (!animated || image?.getAttribute("src") !== src) {
        const animate = animated && image !== null && typeof IntersectionObserver !== "undefined";
        return <img src={src} className={classes} alt={alt} draggable={false}
            onLoad={animate ? event => setImage(event.currentTarget) : undefined} />;
    }
    return <canvas ref={canvas} className={classes}
        width={image.naturalWidth} height={image.naturalHeight}
        role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt} />;
}
