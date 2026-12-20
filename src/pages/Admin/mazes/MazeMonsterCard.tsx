import MonsterCard from "@/components/MonsterCard/MonsterCard";
import { useStoredImage } from "../catalog/useCatalogImage";
import type { Monster } from "../monsters/model";

export default function MazeMonsterCard({ userId, monster }: { userId: number; monster: Monster }) {
    const image = useStoredImage("monsters", userId, monster);
    return <MonsterCard compact monster={monster} image={image.url} />;
}
