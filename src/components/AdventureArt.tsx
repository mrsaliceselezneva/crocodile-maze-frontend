import sheet from "@/assets/maze/dragon.png";

type Tile = 0 | 1 | 2 | 3 | 4 | "tent";

// Границы рисунков учитывают кончики крыльев и когти у края соседней ячейки.
const windows = [
    [0, 0, 512, 470], [512, 0, 512, 470], [1024, 0, 512, 470],
    [0, 492, 488, 532], [488, 485, 566, 539], [1054, 512, 482, 512],
];

export default function AdventureArt({ tile, className }: { tile: Tile; className?: string }) {
    const rect = windows[tile === "tent" ? 5 : tile];
    const [, , width, height] = rect;
    return <svg className={className} aria-hidden="true" viewBox={`0 0 ${width} ${height}`}>
        <svg width={width} height={height} overflow="hidden" viewBox={rect.join(" ")}>
            <image href={sheet} width="1536" height="1024" />
        </svg>
    </svg>;
}
