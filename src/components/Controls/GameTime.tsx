// В базе IANA у зон Etc/GMT знак смещения обратный. Игровое время на четыре часа впереди.
const timeZone = "Etc/GMT-4";
const short = new Intl.DateTimeFormat("ru-RU", { timeZone, dateStyle: "short", timeStyle: "short" });
const long = new Intl.DateTimeFormat("ru-RU", { timeZone, dateStyle: "long", timeStyle: "short" });

export default function GameTime({ at, longDate = false }: { at: string; longDate?: boolean }) {
    return <time dateTime={at}>{(longDate ? long : short).format(new Date(at))}</time>;
}
