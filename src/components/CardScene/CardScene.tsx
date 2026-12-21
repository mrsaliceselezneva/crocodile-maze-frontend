import type { ReactNode } from "react";
import TorchArt from "@/components/TorchArt/TorchArt";
import "./CardScene.css";

type CardSceneProps = {
    imageSrc?: string;
    children: ReactNode;
};

export default function CardScene({ imageSrc, children }: CardSceneProps) {
    return (
        <main className="card-scene">
            {imageSrc && <TorchArt className="card-scene__backdrop" src={imageSrc} alt="" />}
            {children}
        </main>
    );
}
