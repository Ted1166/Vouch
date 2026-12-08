import { shortAddress } from "../lib/format";
import { useData } from "../state/data";
import { useWallet } from "../state/wallet";
import { Logo } from "./Logo";

export type PageId = "radio" | "invoices" | "payees" | "policy" | "receipts";

export const pages: { id: PageId; label: string }[] = [
    { id: "radio", label: "Radio" },
    { id: "invoices", label: "Invoices" },
    { id: "payees", label: "Payees" },
    { id: "policy", label: "Guard" },
    { id: "receipts", label: "Receipts" },
];

export function TopBar({ page, onNavigate }: { page: PageId; onNavigate(page: PageId): void }) {
    const { alerts, apiError, live } = useData();
    const wallet = useWallet();
    const pending = alerts.filter((alert) => alert.status === "pending").length;

    return (
        <header className="topbar">
            <a className="brand" href="#radio" onClick={() => onNavigate("radio")} aria-label="Vouch home">
                <Logo size={38} />
                <span className="brand-text">
                    <span className="brand-name">Vouch</span>
                    <span className="mono-label blue brand-tag">PAYEE CONFIRMATION GUARD</span>
                </span>
            </a>

            <nav className="nav" aria-label="Sections">
                {pages.map((item) => (
                    <a
                        key={item.id}
                        href={`#${item.id}`}
                        className={`nav-pill ${page === item.id ? "nav-active" : ""}`}
                        aria-current={page === item.id ? "page" : undefined}
                        onClick={() => onNavigate(item.id)}
                    >
                        {item.label}
                        {item.id === "radio" && pending > 0 ? <span className="nav-badge">{pending}</span> : null}
                    </a>
                ))}
            </nav>

            <div className="topbar-right">
                <span className={`live ${apiError ? "live-bad" : live ? "live-on" : "live-poll"}`} title={apiError ?? (live ? "Live updates connected" : "Polling for updates")}>
                    <span className="live-dot" aria-hidden="true" />
                    <span className="mono-label">{apiError ? "AGENT OFFLINE" : live ? "LIVE" : "POLLING"}</span>
                </span>
                {wallet.address ? (
                    <button type="button" className="btn btn-wallet" onClick={wallet.disconnect} title="Disconnect">
                        <span className={`owner-dot ${wallet.isOwner ? "owner-yes" : "owner-no"}`} aria-hidden="true" />
                        {shortAddress(wallet.address)}
                        <span className="wallet-role">{wallet.wrongNetwork ? "wrong network" : wallet.isOwner ? "owner" : "not owner"}</span>
                    </button>
                ) : (
                    <button type="button" className="btn btn-primary" onClick={() => void wallet.connect()} disabled={wallet.connecting}>
                        {wallet.connecting ? "Connecting..." : "Connect wallet"}
                    </button>
                )}
            </div>
        </header>
    );
}
