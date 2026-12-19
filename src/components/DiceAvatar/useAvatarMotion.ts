import { useMemo } from "react";
import {
    blend, chooseGesture, dieTransform, durations, eyeTransform, idleDelay, idlePose, rest, trackingPose,
    type AvatarMotion, type Gesture, type Pose,
} from "./motion";

type Target = { die: SVGSVGElement; eyes: SVGGElement; pose: Pose; goal: Pose };
type Action = { name: Gesture; start: number; direction: number };

// У кнопки и открытого профиля общая шкала времени, но разные центры взгляда.
function createMotionRef(followCursor: boolean, idleAnimation: boolean) {
    const targets = new Set<Target>();
    let pointer: { x: number; y: number } | null = null;
    let action: Action | null = null;
    let previous: Gesture | undefined;
    let nextIdle = Infinity;
    let hiddenAt = 0;
    let lastFrame = 0;
    let frame = 0;
    let timer = 0;
    let measure = false;
    let listeners: AbortController;

    function pause() {
        window.clearTimeout(timer);
        cancelAnimationFrame(frame);
        frame = timer = lastFrame = 0;
    }

    function wake() {
        if (document.hidden || frame) return;
        window.clearTimeout(timer);
        frame = requestAnimationFrame(draw);
    }

    function draw(now: number) {
        frame = 0;
        const dt = lastFrame ? Math.min(64, now - lastFrame) : 16;
        lastFrame = now;

        if (now >= nextIdle) {
            previous = chooseGesture(previous);
            action = { name: previous, start: now, direction: Math.random() < .5 ? -1 : 1 };
            pointer = null;
            nextIdle = Infinity;
            // Начинаем движение из текущего положения без скачка в центр.
            for (const target of targets) target.goal = target.pose;
        }

        // Измеряем неподвижный контейнер только после движения или смены раскладки.
        if (measure && pointer) {
            for (const target of targets) {
                const box = target.die.parentElement!.getBoundingClientRect();
                target.goal = trackingPose(pointer.x - box.left - box.width / 2, pointer.y - box.top - box.height / 2);
            }
        }
        measure = false;

        const elapsed = action ? now - action.start : 0;
        const idle = action && idlePose(action.name, elapsed / durations[action.name], action.direction);
        // Глаза догоняют курсор быстрее корпуса. Затухание зависит от времени, а не от частоты кадров.
        const head = idle ? Math.max(0, 1 - elapsed / 220) ** 3 : Math.exp(-dt / 82);
        const eyes = idle ? head ** 2 : Math.exp(-dt / 47);
        let moving = false;
        for (const target of targets) {
            const goal = idle ?? (pointer ? target.goal : rest);
            const from = idle ? target.goal : target.pose;
            const pose = head ? blend(from, goal, head, eyes) : goal;
            if (pose !== target.pose) {
                target.die.style.transform = dieTransform(pose);
                target.eyes.style.transform = eyeTransform(pose);
                target.pose = pose;
            }
            if (!idle && pose !== goal) moving = true;
        }

        if (action && elapsed >= durations[action.name]) {
            action = null;
            nextIdle = now + 1800 + Math.random() * 3400;
        }
        if (action || moving) {
            wake();
        } else {
            // В паузах и при неподвижной мыши не запрашиваем кадры.
            lastFrame = 0;
            if (idleAnimation) timer = window.setTimeout(wake, Math.max(0, nextIdle - now));
        }
    }

    function track(event: PointerEvent) {
        if (event.pointerType !== "mouse" || document.hidden) return;
        pointer = { x: event.clientX, y: event.clientY };
        action = null;
        if (idleAnimation) nextIdle = performance.now() + idleDelay;
        measure = true;
        wake();
    }

    function leave() {
        if (!pointer) return;
        pointer = null;
        if (idleAnimation) nextIdle = performance.now() + idleDelay;
        wake();
    }

    function onPointerOut(event: PointerEvent) {
        if (!event.relatedTarget && event.pointerType === "mouse") leave();
    }

    function onLayout() {
        if (!pointer) return;
        measure = true;
        wake();
    }

    function visibility() {
        if (document.hidden) {
            hiddenAt = performance.now();
            pause();
        } else {
            const paused = performance.now() - hiddenAt;
            if (action) action.start += paused;
            nextIdle += paused;
            measure = true;
            wake();
        }
    }

    // React 19 вызывает очистку callback ref также при закрытии меню и смене режима.
    return (die: SVGSVGElement | null) => {
        const eyes = die?.querySelector<SVGGElement>(".dice-avatar__eyes");
        if (!die || !eyes) return;
        const target = { die, eyes, pose: rest, goal: rest };
        targets.add(target);
        if (targets.size === 1) {
            const now = performance.now();
            hiddenAt = now;
            if (idleAnimation) nextIdle = now + (followCursor ? idleDelay : 1100 + Math.random() * 1100);
            listeners = new AbortController();
            const { signal } = listeners;
            document.addEventListener("visibilitychange", visibility, { signal });
            if (followCursor) {
                window.addEventListener("pointermove", track, { signal, capture: true });
                window.addEventListener("pointerout", onPointerOut, { signal, capture: true });
                window.addEventListener("blur", leave, { signal });
                window.addEventListener("resize", onLayout, { signal });
                window.addEventListener("scroll", onLayout, { signal, capture: true });
            }
        }
        measure = true;
        wake();
        return () => {
            targets.delete(target);
            die.style.transform = "";
            eyes.style.transform = "";
            if (targets.size) return;
            pause();
            pointer = action = null;
            listeners.abort();
        };
    };
}

export function useAvatarMotion({ followCursor, idleAnimation }: AvatarMotion) {
    return useMemo(() => followCursor || idleAnimation
        ? createMotionRef(followCursor, idleAnimation)
        : undefined, [followCursor, idleAnimation]);
}
