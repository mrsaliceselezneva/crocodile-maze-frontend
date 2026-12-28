import { Link } from "react-router";
import { mazeLabel } from "@/api/mazeName";
import Icon from "@/components/Controls/Icon";
import play from "@/i18n/ru/game.json";
import text from "@/i18n/ru/groups.json";
import { gameParams } from "../../AccountPage/routes";
import type { Assignment } from "../../Game/model";

export function PlayLink({ game }: { game?: Assignment }) {
    if (!game) return null;
    const label = game.finished_at ? play.done : game.closed ? text.closed : game.locked ? text.locked
        : game.started || game.moves > 0 ? play.continue : play.start;
    const to = "/groups?" + gameParams(game.id, game.can_manage === false ? undefined : game.group_id);
    return <div className="group-play">
        {game.locked || (game.closed && !game.finished_at)
            ? <span className="group-result" data-state="locked"><Icon name="lock" />{label}</span>
            : <Link to={to} aria-label={label + " · " + mazeLabel(game)}
                className={game.finished_at ? "maze-button" : "maze-button maze-button--accent"}>
                {label}<Icon name={game.finished_at ? "check" : "forward"} />
            </Link>}
        {game.moves > 0 && <small>{text.moves} · {game.moves}</small>}
    </div>;
}

export function PlayGroups({ groups }: { groups: Assignment[][] }) {
    return <section className="group-section" aria-label={text.playGroups}>
        <div className="group-tools"><h3>{text.playGroups}</h3></div>
        {groups.map(games => <section key={games[0].group_id} className="admin-panel group-games">
            <h4>{games[0].group_name}</h4>
            <ol>
                {games.map(game => <li key={game.id}>
                    <strong>{mazeLabel(game)}</strong>
                    <PlayLink game={game} />
                </li>)}
            </ol>
        </section>)}
    </section>;
}
