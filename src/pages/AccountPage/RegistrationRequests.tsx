import { useState } from "react";
import { CheckOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Input } from "antd";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, common } from "@/i18n";
import { useApproveRegistration, type useRegistrationRequests } from "./useRegistrationRequests";
import "./RegistrationRequests.css";

type Props = {
    adminId: number;
    requests: ReturnType<typeof useRegistrationRequests>;
};

const text = account.requests;

export default function RegistrationRequests({ adminId, requests }: Props) {
    const [search, setSearch] = useState("");
    const approval = useApproveRegistration(adminId);
    const query = search.trim().toLowerCase().replace(/^@/, "");
    const rows = requests.data?.filter(({ first_name, last_name, username }) =>
        `${first_name} ${last_name} ${username}`.toLowerCase().includes(query),
    );

    return (
        <section className="requests" aria-labelledby="requests-title">
            <div className="requests__tools">
                <h2 id="requests-title">{text.title}</h2>
                <Input
                    type="search"
                    aria-label={text.search}
                    placeholder={text.search}
                    prefix={<SearchOutlined aria-hidden="true" />}
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                />
                <Button
                    aria-label={text.refresh}
                    title={text.refresh}
                    icon={<ReloadOutlined />}
                    disabled={requests.isFetching || approval.isPending}
                    onClick={() => void requests.refetch()}
                />
            </div>
            {requests.error && (
                <p className="requests__error" role="alert">
                    {requests.error.message}
                    <Button disabled={requests.isFetching} onClick={() => void requests.refetch()}>{common.retry}</Button>
                </p>
            )}
            {approval.error && <p className="requests__error" role="alert">{approval.error.message}</p>}
            {approval.isSuccess && (
                <p className="requests__notice" role="status">
                    {text[approval.data].replace("{handle}", () => approval.variables.username)}
                </p>
            )}
            {requests.isPending && <p className="requests__empty" role="status">{common.loading}</p>}
            {rows && (rows.length === 0 ? (
                <p className="requests__empty" role="status">{requests.data?.length ? text.noMatches : text.empty}</p>
            ) : (
                <table className="requests__table" aria-labelledby="requests-title">
                    <thead>
                        <tr>
                            <th scope="col">{text.student}</th>
                            <th scope="col">{account.profile.codeforces}</th>
                            <th scope="col">{text.action}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ id, first_name, last_name, username, avatar }) => (
                            <tr key={id}>
                                <th scope="row">
                                    <div className="requests__student">
                                        <DiceAvatar avatar={avatar} />
                                        <span>{[first_name, last_name].filter(Boolean).join(" ") || text.unnamed}</span>
                                    </div>
                                </th>
                                <td className="requests__handle">@{username}</td>
                                <td>
                                    <Button
                                        type="primary"
                                        icon={<CheckOutlined />}
                                        aria-label={`${text.approve} @${username}`}
                                        loading={approval.isPending && approval.variables.id === id}
                                        disabled={approval.isPending && approval.variables.id !== id}
                                        onClick={() => approval.mutate({ id, username })}
                                    >
                                        {text.approve}
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            ))}
        </section>
    );
}
