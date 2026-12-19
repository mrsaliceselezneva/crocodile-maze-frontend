export default function CodeforcesHandle({ username }: { username: string }) {
    const handle = username.replace(/^@+/, "");
    return (
        <a
            className="codeforces-handle"
            href={`https://codeforces.com/profile/${encodeURIComponent(handle)}`}
            target="_blank"
            rel="noopener noreferrer"
        >
            {handle}
        </a>
    );
}
