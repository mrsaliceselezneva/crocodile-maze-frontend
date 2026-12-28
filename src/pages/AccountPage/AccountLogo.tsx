import { NavLink } from "react-router";
import type { User } from "@/api/auth";
import crocodile from "@/assets/auth/crocodile.png";
import posts from "@/i18n/ru/posts.json";
import { pagesFor } from "./routes";

type Props = { role: User["role"]; onOpen: () => void };

export default function AccountLogo({ role, onOpen }: Props) {
    const image = <img src={crocodile} width={87} alt="" draggable={false} />;
    const dragon = pagesFor(role).find(page => page.path === "/dragon");
    if (!dragon) return <span className="account-logo">{image}</span>;

    const title = posts.dragon.title;
    return <NavLink to={dragon.path} className="account-logo" title={title} aria-label={title} onClick={onOpen}>
        {image}
    </NavLink>;
}
