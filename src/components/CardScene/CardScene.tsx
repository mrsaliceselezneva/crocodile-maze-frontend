import type { ReactNode } from "react";
import "./CardScene.css";

type CardSceneProps = {
    imageSrc?: string;
    children: ReactNode;
};

export default function CardScene({ imageSrc, children }: CardSceneProps) {
    return (
        <main className="card-scene">
            {imageSrc && <img className="card-scene__backdrop" src={imageSrc} alt="" />}
            {children}
        </main>
    );
}
