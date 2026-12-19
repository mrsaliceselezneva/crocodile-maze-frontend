export type AvatarMotion = { followCursor: boolean; idleAnimation: boolean };

export const idleDelay = 3000;
export const durations = { blink: 190, glance: 1600, sway: 1850, tilt: 1220, hop: 610, spin: 1260 };
export type Gesture = keyof typeof durations;

export const rest = { x: 0, y: 0, roll: 0, gazeX: 0, gazeY: 0, open: 1, lift: 0 };
export type Pose = typeof rest;

// Вблизи центра направление меняется плавно, вдали амплитуда ограничена.
export function trackingPose(dx: number, dy: number): Pose {
    const distance = Math.hypot(dx, dy, 135);
    const gaze = Math.hypot(dx, dy, 68);
    return {
        ...rest, x: dx / distance, y: dy / distance, roll: 6 * dx / distance,
        gazeX: dx / gaze, gazeY: dy / gaze,
    };
}

export function chooseGesture(last?: Gesture): Gesture {
    const chance = Math.random();
    if (chance < .04 && last !== "spin") return "spin";
    if (chance < .33 && last !== "blink") return "blink";
    if (chance < .55 && last !== "glance") return "glance";
    if (chance < .74 && last !== "sway") return "sway";
    if (last === "hop" || (chance < .89 && last !== "tilt")) return "tilt";
    return "hop";
}

export function idlePose(gesture: Gesture, progress: number, direction: number): Pose {
    if (progress <= 0 || progress >= 1) return rest;
    const pulse = Math.sin(progress * Math.PI) ** 2;
    const wave = direction * Math.sin(progress * 2 * Math.PI) * Math.sin(progress * Math.PI);
    switch (gesture) {
        case "blink": return { ...rest, open: 1 - .92 * pulse };
        case "glance": return { ...rest, gazeX: 1.4 * wave, gazeY: -.23 * pulse, x: .38 * wave };
        case "sway": return { ...rest, roll: 8 * wave, x: .4 * wave };
        case "tilt": return { ...rest, roll: direction * 10 * pulse, y: -.58 * pulse, gazeY: -.4 * pulse };
        case "hop": return { ...rest, lift: 4 * progress * (1 - progress), roll: 3 * direction * pulse };
        case "spin": return { ...rest, roll: 360 * direction * progress ** 2 * (3 - 2 * progress) };
    }
}

// При прерывании оборота возвращаемся к указателю по короткой дуге.
export function blend(from: Pose, to: Pose, head: number, eyes: number): Pose {
    const angle = from.roll - to.roll;
    const roll = angle - 360 * Math.round(angle / 360);
    const next = {
        x: to.x + (from.x - to.x) * head,
        y: to.y + (from.y - to.y) * head,
        roll: to.roll + roll * head,
        lift: to.lift + (from.lift - to.lift) * head,
        gazeX: to.gazeX + (from.gazeX - to.gazeX) * eyes,
        gazeY: to.gazeY + (from.gazeY - to.gazeY) * eyes,
        open: to.open + (from.open - to.open) * eyes,
    };
    return Math.max(Math.abs(next.x - to.x), Math.abs(next.y - to.y),
        Math.abs(next.roll - to.roll) / 10, Math.abs(next.lift - to.lift),
        Math.abs(next.gazeX - to.gazeX), Math.abs(next.gazeY - to.gazeY),
        Math.abs(next.open - to.open)) < .001 ? to : next;
}

export function dieTransform({ x, y, roll, lift }: Pose) {
    if (!x && !y && !roll && !lift) return "";
    // У К4 самый большой радиус при вращении. Оставляем запас и для прыжка.
    const angle = Math.abs(roll - 360 * Math.round(roll / 360));
    const scale = 1 - .12 * Math.min(1, angle / 32) - .104 * lift;
    return `translateY(${-5.8 * lift}%) perspective(160px) rotateZ(${roll}deg) rotateY(${x * 16}deg) rotateX(${-y * 14}deg) scale(${scale})`;
}

export function eyeTransform({ gazeX, gazeY, open }: Pose) {
    if (!gazeX && !gazeY && open === 1) return "";
    return `translate(${gazeX * 2.45}px, ${gazeY * 1.9}px) scaleY(${open})`;
}
