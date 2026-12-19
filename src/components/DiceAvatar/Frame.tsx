import type { ReactNode } from "react";
import type { FrameStyle } from "./frameStyle";

// В координатах аватара внешний радиус равен 22. Все слои имеют общие центры скругления.
function Ring({ color, width, inset = 0 }: { color: string; width: number; inset?: number }) {
    const offset = inset + width / 2;
    const size = 64 - 2 * offset;
    return (
        <rect x={offset} y={offset} width={size} height={size} rx={22 - offset}
            fill="none" stroke={color} strokeWidth={width} />
    );
}

// Повторяем верхнюю сторону с правым скруглением, сохраняя направление узора.
function Sides({ children }: { children: ReactNode }) {
    return [0, 90, 180, 270].map(angle => (
        <g key={angle} transform={`rotate(${angle} 32 32)`}>{children}</g>
    ));
}

const frames = {
    moss: (
        <Sides>
            <path fill="#496338" d="M20 1H43A21 21 0 0 1 63 21Q59 23 58 20Q55 19 56 16
                Q53 17 53 13Q49 13 50 10Q46 11 46 8Q43 10 41 6Q38 7 36 5Q33 6 31 5
                Q28 8 25 6Q21 8 20 5Z" />
            <path fill="#6E8E42" d="M19 2Q21-.6 25 .7Q28-.6 30 1Q32 0 35 1Q38-.6 41 .8
                Q44-.6 47 1Q51 1 52 3Q56 3 57 6Q60 7 60 10Q63 11 63 16Q65 17 63 20
                Q61 22 59 20Q57 20 57 16Q55 16 56 13Q52 14 52 10Q49 11 48 7Q46 8 44 6
                Q41 9 40 5Q36 6 35 4Q32 5 31 3Q28 6 26 5Q24 7 22 4L20 4Z" />
            <path fill="#91AD53" d="M21 1Q24 0 25 1.5Q28-.3 30 1Q29 4 26 3Q23 5 21 1Z
                M34 2Q36 0 39 1Q38 4 34 2ZM40 2Q44-1 48 2Q47 5 44 4Q41 6 40 2Z
                M50 3Q54 3 55 6Q58 6 58 10Q55 11 54 8Q50 8 50 3ZM59 12Q62 12 62 17Q58 17 59 12Z" />
            <path fill="#7B9C47" d="M22 4Q22 9 25 6Q29 7 29 4ZM42 5Q42 10 45 7Q48 8 48 5Z
                M55 11Q51 11 52 13Q51 16 54 15Q57 15 57 12Z" />
            <path fill="#BED374" d="M23 2Q25-1 27 1Q27 3 23 2ZM42 2Q45 0 46 2Q45 4 42 2Z
                M51 5Q51 3 54 5Q54 7 51 5ZM55 9Q56 6 58 9Q57 10 55 9Z" />
            <g fill="#A6BC5F">
                <circle cx="23" cy="5.6" r=".95" />
                <circle cx="31.7" cy="2.3" r="1" />
                <circle cx="45" cy="5.8" r="1.1" />
                <circle cx="53.4" cy="13" r="1.35" />
                <circle cx="57.7" cy="17.5" r=".85" />
                <circle cx="61" cy="20" r="1.1" />
            </g>
        </Sides>
    ),
    gold: (
        <>
            <Ring color="#935324" width={5.7} />
            <Ring color="#D9902B" width={4.5} inset={.35} />
            <Ring color="#F1BD52" width={3} inset={.4} />
            <Sides>
                <path fill="#FFE19A" d="M22 .4H32L27 3.4H22A18.6 18.6 0 0 0 13.5 5.46L16 1.25A21.6 21.6 0 0 1 22 .4Z
                    M38 .4H42A21.6 21.6 0 0 1 54.6 4.46L51 5.72A18.6 18.6 0 0 0 42 3.4H34Z" />
                <path fill="#BD7422" d="M27 3.4L32 .4H36L31 3.4Z
                    M54.6 4.46A21.6 21.6 0 0 1 62.75 16L58.54 13.5A18.6 18.6 0 0 0 51 5.72Z" />
                <path fill="#FFF2BC" d="M17 1.6Q21 0 29 .5L25 1.8ZM44 .8Q50 1.2 54 4.5L51 4Z" />
            </Sides>
            <Ring color="#FFD67A" width={.8} inset={4.2} />
        </>
    ),
    ice: (
        <>
            <Ring color="#5389A5" width={5.4} />
            <Sides>
                <path fill="#91CBDF" d="M22 .4L30 .9L36 0L45 .5L51 2L58 7L62 13L63.6 22H59L57 18L56 14
                    L50 10L45 6L38 5L31 6L28 5L22 5Z" />
                <path fill="#639DBB" d="M22 5L30 .9L27 4L31 6ZM35 5L42 .5L39 4L45 6ZM51 2L50 10L47 5Z
                    M58 7L56 14L52 9ZM62 13L59 22L57 18Z" />
                <path fill="#C5EAF3" d="M22 .4L30 .9L22 5ZM30 .9L36 0L31 5.7ZM36 0L45 .5L47 5L42 2L35 5Z
                    M51 2L58 7L54 7L50 10ZM58 7L62 13L56 14ZM59 22L62 13L63.6 22Z" />
                <path fill="#F0FCFF" d="M22 .4L29 1L22 3ZM34 1L36 0L44 .5ZM51 2L55 5L51 4L50 9Z
                    M58 7L61 12L58 10ZM61 22L62 16L63.6 22Z" />
            </Sides>
        </>
    ),
    stone: (
        <>
            <Ring color="#414540" width={5.8} />
            <Sides>
                <g stroke="#3B3D39" strokeWidth=".85" strokeLinejoin="round">
                    <path fill="#93958C" d="M22 .5L31 .3L30 5.8L23 6L21 4Z" />
                    <path fill="#A4A397" d="M31 .3L41 .4L43 3L41 6.3L30 5.8Z" />
                    <path fill="#868B83" d="M41 .4L47 .8L51 2.5L48 7L42 6L43 3Z" />
                    <path fill="#A6A59B" d="M51 2.5L55 4.8L58.6 8L54 11.6L48 7Z" />
                    <path fill="#81867F" d="M58.6 8L62 13L62 15L56.5 16L54 11.6Z" />
                    <path fill="#A09F95" d="M62 15L63.6 18L63.5 22L60 21L58 23L56.5 16Z" />
                </g>
                <path fill="#C8C8B9" d="M22 2L23 1H30L26 2ZM31.5 2L32 1H40L38 2ZM44 2L49 2.5L47 3.6Z
                    M50 6L51.5 3.5L55 6L52 5ZM58 10L60 12L58 11ZM61.5 16L63 21L61 19Z" />
                <path fill="none" stroke="#52564F" strokeWidth=".9" d="M34 .7L36 2L35 4L37 5.8M35.5 3L38 2.4M57 12L59 14L61 13M52 7L54 10" />
            </Sides>
        </>
    ),
    vine: (
        <Sides>
            <path fill="none" stroke="#847247" strokeWidth="2.2" strokeLinecap="round"
                d="M21.5 2.4C28 .2 36 5 43 2.7C51 .1 61.6 11 61.6 22.5" />
            <path fill="none" stroke="#B89C59" strokeWidth=".8"
                d="M22 1.8C28-.3 36 4.4 43 2.1C51-.5 62.2 11 62.2 22" />
            <path fill="none" stroke="#99AB59" strokeWidth="1.15" strokeLinecap="round"
                d="M55 7C48 4 46 12 50 12C53 12 52 8.5 50 10" />
            <path fill="#629149" d="M30 2.3Q28 9 19 7Q22 2 30 2.3ZM39 3Q36 9 30 7Q32 3 39 3Z
                M45 2.3Q39 4 34 .35Q41 .1 45 2.3ZM50 3Q47 9 40 7Q43 3 50 3Z
                M58 10Q52 5 50 1.7Q57 3 58 10ZM61 16Q54 16 53 9Q59 11 61 16Z
                M62 22Q55 23 54 16Q60 16 62 22Z" />
            <path fill="#A4C868" d="M30 2.3Q25 4 19 7Q22 2 30 2.3ZM39 3L30 7Q32 3 39 3Z
                M45 2.3Q39 4 34 .35ZM50 3L40 7Q43 3 50 3ZM58 10Q52 5 50 1.7Z
                M61 16L53 9Q59 11 61 16ZM62 22L54 16Q60 16 62 22Z" />
            <path fill="none" stroke="#476435" strokeWidth=".7" d="M30 2.3L23 5.5M39 3L33 5.5
                M50 3L43 6M61 16L56 12M62 22L56 17.5" />
        </Sides>
    ),
    stars: (
        <>
            <Ring color="#6B648E" width={5.7} />
            <Ring color="#464068" width={5} inset={.7} />
            <Sides>
                <path fill="#FFE4A1" d="M31 .4Q32 3.2 35.5 4Q32 4.6 31 8Q30 4.6 26.5 4Q30 3.2 31 .4Z
                    M54 4.4Q54.6 7.3 58 8Q54.6 8.6 54 12Q53.3 8.6 50 8Q53.3 7.3 54 4.4Z" />
                <path fill="#E0D9FF" d="M42 1L43 3.3L45.5 4L43 5L42 7L41 5L38.5 4L41 3.3Z
                    M59.5 13L60.3 15.4L63 16L60.3 17L59.5 19.5L58.6 17L56 16L58.6 15.4Z" />
                <g fill="#FFF2CD">
                    <circle cx="22" cy="3" r="1.25" />
                    <circle cx="25" cy="5.6" r=".65" />
                    <circle cx="36.8" cy="2.1" r=".85" />
                    <circle cx="47.7" cy="4.3" r="1.15" />
                    <circle cx="58.8" cy="11.5" r=".65" />
                </g>
            </Sides>
        </>
    ),
    fire: (
        <>
            <Ring color="#C44824" width={3.4} />
            <Ring color="#F5832C" width={2} />
            <Sides>
                <path fill="#C44824" d="M21 2H42Q56 3 62 20C56 18 58 14 51 13Q53 12 55 13
                    C53 8 44 12 41 6Q44 8 47 6C41 4 38 6 35 8L37 4C32 8 28 3 18 9Q19 6 25 4L21 3Z" />
                <path fill="#F0782A" d="M16 4C21 1 31 1 39 1.5C34 2 32 6 28 4Q31 4 32 2C27 5 24 3 21 6
                    Q21 4 23 3ZM40 2C48 0 57 6 60 14C55 8 51 9 46 8Q50 8 51 6Q43 7 40 2Z
                    M55 11Q61 12 63 22Q61 19 57 18Q59 18 59 16Z" />
                <path fill="#FFCF55" d="M17 2.5Q22 0 32 .4Q24 1 23 3Q23 2 24 1.5Z
                    M30 4Q35-.2 43 .5Q40 1 38 3L39 1.7ZM43 1Q53 2 57 8Q54 5 48 6L51 4Q45 4 43 1Z
                    M55.5 6Q64 13 63.5 21Q62 18 59 17Q61 17 62 18Q62 14 56 11Q57 11 59 12Z" />
                <path fill="#FFAE3D" d="M42 8Q43 10 46 10L45 11ZM53 16L55 18L54 19Z" />
            </Sides>
        </>
    ),
};

export function Frame({ frame }: { frame: FrameStyle }) {
    return (
        <svg className="dice-avatar__rim" viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
            {frames[frame]}
        </svg>
    );
}
