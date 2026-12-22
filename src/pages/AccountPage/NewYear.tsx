import "./NewYear.css";

// Снежинки начинают на разной высоте. Переходы по страницам и обновления
// баланса не меняют их траектории и не требуют таймера в React.
const flakes = Array.from({ length: 60 }, (_, i) => {
    const size = 2 + i % 3;
    const seconds = 21 - size * 3 + i % 5;
    return <i key={i} style={{
        left: `${(i * 61.803 + 5) % 100}%`,
        width: i % 7 === 0 ? 11 : size,
        opacity: .25 + (i % 6) * .075,
        animationDuration: `${seconds}s, ${seconds / 4}s`,
        animationDelay: `-${seconds * ((i * 37 + 13) % 101) / 101}s`,
    }} />;
});

export default function NewYear() {
    return <div className="new-year" aria-hidden="true">{flakes}</div>;
}
