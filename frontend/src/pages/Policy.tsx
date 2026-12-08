import { PERMISSION_HOLD, PERMISSION_PAY } from "@vouch/payee-guard";
import { useState } from "react";
import { parseUnits } from "viem";
import { AddressChip, explorerAddress } from "../components/Address";
import { Card, Empty, Meter, Row } from "../components/Card";
import { Pill } from "../components/Pill";
import { formatDateTime, formatDuration, formatMoney } from "../lib/format";
import { useData } from "../state/data";
import { useWallet } from "../state/wallet";

export function PolicyPage() {
    const { policy, config, chainNow } = useData();
    const wallet = useWallet();
    const [armed, setArmed] = useState(false);
    const [days, setDays] = useState("14");
    const [cap, setCap] = useState("");

    if (!policy || !config) return <div className="page"><Empty title="Loading the guard" /></div>;

    const canAct = wallet.isOwner && !wallet.wrongNetwork;
    const symbol = policy.token.symbol;
    const session = policy.session;
    const explorer = config.explorerUrl;
    const spent = Number.parseFloat(policy.spentToday.display);
    const dailyCap = Number.parseFloat(policy.policy.dailyCap.display);
    const sessionSpent = Number.parseFloat(session.spent.display);
    const sessionCap = Number.parseFloat(session.spendCap.display);
    const expired = !session.revoked && !session.active;
    const dayCount = Number.parseInt(days, 10);
    const capValid = cap.length > 0 && Number.isFinite(Number(cap)) && Number(cap) > 0;
    const regrantReady = capValid && Number.isInteger(dayCount) && dayCount > 0 && dayCount <= 90;

    const revoke = async () => {
        if (!armed) {
            setArmed(true);
            setTimeout(() => setArmed(false), 5000);
            return;
        }
        setArmed(false);
        await wallet.runTx("Revoke agent key", (client) => client.revokeSession(session.address));
    };

    const regrant = async () => {
        if (!regrantReady) return;
        const expiresAt = BigInt(chainNow(Date.now()) + dayCount * 86_400);
        await wallet.runTx("Grant agent key", (client) =>
            client.grantSession(session.address, expiresAt, PERMISSION_PAY | PERMISSION_HOLD, parseUnits(cap, policy.token.decimals)),
        );
    };

    return (
        <div className="page">
            <div className="page-head">
                <h1 className="page-title">Guard</h1>
                <p className="muted">These limits live in the contract. The agent cannot change them, and neither can anything it reads.</p>
            </div>

            <div className="grid-two">
                <Card title="Limits enforced by the contract">
                    <Row label="Per-invoice limit">
                        <strong>
                            {formatMoney(policy.policy.perInvoiceLimit.display)} {symbol}
                        </strong>
                    </Row>
                    <Row label="Daily cap">
                        {formatMoney(policy.policy.dailyCap.display)} {symbol}
                    </Row>
                    <Meter value={spent} max={dailyCap} tone={dailyCap > 0 && spent / dailyCap > 0.8 ? "orange" : "blue"} />
                    <p className="small muted">
                        {formatMoney(policy.spentToday.display)} spent today, {formatMoney(policy.remainingToday.display)} left.
                    </p>
                    <Row label="New payee time lock">{formatDuration(policy.policy.timelock)}</Row>
                    <Row label="Hold window">{formatDuration(policy.policy.holdWindow)}</Row>
                    <Row label="Identity check required">{policy.policy.requireVerifiedPayee ? "Yes" : "No"}</Row>
                    <Row label="Vault balance">
                        <strong>
                            {formatMoney(policy.vault.display)} {symbol}
                        </strong>
                    </Row>
                    <Row label="Payments">
                        {policy.paused ? <Pill tone="bad">Paused</Pill> : <Pill tone="ok">Running</Pill>}
                    </Row>
                    <div className="action-row">
                        {policy.paused ? (
                            <button type="button" className="btn btn-primary btn-small" disabled={!canAct} onClick={() => void wallet.runTx("Resume payments", (client) => client.unpause())}>
                                Resume payments
                            </button>
                        ) : (
                            <button type="button" className="btn btn-hold btn-small" disabled={!canAct} onClick={() => void wallet.runTx("Pause payments", (client) => client.pause())}>
                                Pause all payments
                            </button>
                        )}
                    </div>
                </Card>

                <Card title="Agent key">
                    <Row label="Address">
                        <AddressChip address={session.address} href={explorerAddress(explorer, session.address)} />
                    </Row>
                    <Row label="Status">
                        <Pill tone={session.active ? "ok" : "bad"}>{session.active ? "Active" : session.revoked ? "Revoked" : "Expired"}</Pill>
                    </Row>
                    <Row label="Expires">{session.expiresAt > 0 ? formatDateTime(session.expiresAt * 1000) : "never granted"}</Row>
                    <Row label="Can">
                        {!session.active
                            ? "nothing while it is not active"
                            : [session.canPay ? "pay confirmed payees" : null, session.canHold ? "hold invoices" : null].filter(Boolean).join(" and ") || "nothing"}
                    </Row>
                    <Row label="Cannot">change payees, limits or withdraw</Row>
                    <Row label="Spent by this key">
                        {formatMoney(session.spent.display)} of {formatMoney(session.spendCap.display)}
                    </Row>
                    <Meter value={sessionSpent} max={sessionCap} tone={sessionCap > 0 && sessionSpent / sessionCap > 0.8 ? "orange" : "blue"} />

                    <div className="action-row">
                        <button type="button" className={`btn ${armed ? "btn-danger-solid" : "btn-danger"}`} disabled={!canAct || !session.active} onClick={() => void revoke()}>
                            {armed ? "Click again to revoke now" : "Revoke agent key"}
                        </button>
                    </div>
                    <p className="small muted">Revoking takes effect on the next block. The agent can no longer pay or hold anything.</p>

                    {!session.active ? (
                        <form
                            className="propose"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void regrant();
                            }}
                        >
                            <p className="field-label">{expired ? "The key has expired. Grant a new one" : "Grant the key again"}</p>
                            <div className="field-row">
                                <input className="input" aria-label="Days" inputMode="numeric" value={days} onChange={(event) => setDays(event.target.value)} />
                                <span className="muted small">days</span>
                                <input className="input" aria-label={`Spend cap in ${symbol}`} placeholder={`cap in ${symbol}`} inputMode="decimal" value={cap} onChange={(event) => setCap(event.target.value)} />
                                <button type="submit" className="btn btn-primary btn-small" disabled={!canAct || !regrantReady}>
                                    Grant
                                </button>
                            </div>
                        </form>
                    ) : null}
                </Card>
            </div>

            <Card title="Contracts">
                <Row label="Owner">
                    <AddressChip address={policy.owner} href={explorerAddress(explorer, policy.owner)} />
                </Row>
                <Row label="PayeeGuard">
                    <AddressChip address={config.deployment.guard} href={explorerAddress(explorer, config.deployment.guard)} />
                </Row>
                <Row label="Session keys">
                    <AddressChip address={config.deployment.sessionKeys} href={explorerAddress(explorer, config.deployment.sessionKeys)} />
                </Row>
                <Row label="Receipts">
                    <AddressChip address={config.deployment.receipts} href={explorerAddress(explorer, config.deployment.receipts)} />
                </Row>
                <Row label={`${symbol} token`}>
                    <AddressChip address={config.deployment.token} href={explorerAddress(explorer, config.deployment.token)} />
                </Row>
            </Card>
        </div>
    );
}
