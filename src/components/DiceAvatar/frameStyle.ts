import type { Avatar, avatarOptions } from "@/api/avatar";

export type FrameStyle = (typeof avatarOptions.frame)[number];

export function frameStyle(frame: Avatar["frame"]): FrameStyle {
    if (frame === "bronze") return "gold";
    if (frame === "amber") return "stone";
    return frame;
}
