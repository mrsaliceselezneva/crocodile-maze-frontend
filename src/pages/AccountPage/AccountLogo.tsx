import { NavLink } from "react-router";
import crocodile from "@/assets/auth/crocodile.png";
import posts from "@/i18n/ru/posts.json";

type Props = { student: boolean; onOpen: () => void };

export default function AccountLogo({ student, onOpen }: Props) {
    const image = <img src={crocodile} width={87} alt="" draggable={false} />;
    if (!student) return <span className="account-logo">{image}</span>;

    const title = posts.dragon.title;
    return <NavLink to="/dragon" className="account-logo" title={title} aria-label={title} onClick={onOpen}>
        {image}
    </NavLink>;
}
