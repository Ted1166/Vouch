import { useState } from "react";
import { Card, Row, Meter } from "../components/Card";
import { AddressChip, explorerAddress } from "../components/Address";
import { DemoPanel } from "../components/DemoPanel";
import { Pill, StatusPill } from "../components/Pill";
import { RadioCard } from "../components/RadioCard";
import { useNow } from "../lib/clock";
import { errorMessage, formatMoney, relativeTime } from "../lib/format";
import type { DecisionKind } from "../lib/types";
import { useData } from "../state/data";
import { useToasts } from "../state/toasts";

export function RadioPage({ onOpenInvoice }: { onOpenInvoice(id: number): void }) {
    const data = useData();
    const { push } = useToasts();
    const now = useNow(250);
    const [selected, setSelected] = useState<number | undefined>(undefined);

    const pending = data.alerts.filter((alert) => alert.status === "pending");
    const current = pending.find((alert) => alert.id === selected) ?? pending[0];
    const vendor = current?.invoice
        ? data.payees?.vendors.find((entry) => entry.vendorId.toLowerCase() === current.invoice?.vendor.id?.toLowerCase())
        : undefined;
    const latest = data.invoices[0];
    const policy = data.policy;
    const symbol = data.config?.token.symbol ?? "tUSD8";
    const seconds = data.config?.alertSeconds ?? 60;

    const decide = async (decision: DecisionKind) => {
        if (!current) return;
        try {
            const result = await data.decide(current.id, decision);
            const status = result.invoice.status;
            if (decision === "pay" && status === "paid") push({ kind: "success", title: "Paid", body: "The contract sent the payment to the confirmed payee." });
            else if (decision === "pay" && status === "needs_owner")
                push({ kind: "info", title: "Held until the payee is confirmed", body: "Open the invoice to confirm the new payee with your wallet." });
            else if (decision === "dispute") push({ kind: "info", title: "Held and marked as disputed", body: "Record the dispute on chain from the invoice page." });
            else push({ kind: "info", title: "Held", body: "No money moved. The invoice is recorded on chain." });
        } catch (error) {
            push({ kind: "error", title: "Could not apply your decision", body: errorMessage(error) });
        }
    };

    const spent = policy ? Number.parseFloat(policy.spentToday.display) : 0;
    const cap = policy ? Number.parseFloat(policy.policy.dailyCap.display) : 0;
    const config = data.config;

    return (
        <div className="page">
            <section className="grid-main">
                <div className="hero-col">
                    {current ? (
                        <RadioCard
                            key={current.id}
                            alert={current}
                            now={data.serverNow(now)}
                            totalSeconds={seconds}
                            confirmedPayee={vendor?.payee}
                            previousPayee={vendor?.previousPayee}
                            onDecide={decide}
                        />
                    ) : (
                        <article className="hero-idle">
                            <p className="mono-label green">WATCHING // {seconds}S WINDOW ARMED</p>
                            <h1 className="hero-big">All clear</h1>
                            <p className="hero-text">
                                Invoices from confirmed payees, under your limits, are paid automatically. Anything unusual opens a {seconds} second radio call right here, and if nobody
                                answers, the invoice is held.
                            </p>
                            {latest ? (
                                <p className="hero-last">
                                    Last action {latest.invoiceNumber ? `#${latest.invoiceNumber}` : `ref ${latest.id}`}: <StatusPill status={latest.status} />
                                    <span className="muted">
                                        {" "}
                                        {latest.vendor.name ?? "unknown vendor"}, {latest.amount.display ? `${formatMoney(latest.amount.display)} ${symbol}` : "no amount"}
                                    </span>
                                </p>
                            ) : (
                                <p className="hero-last muted">No invoices yet. Send a sample below to see the guard work.</p>
                            )}
                        </article>
                    )}

                    {pending.length > 1 ? (
                        <div className="queue" role="tablist" aria-label="Waiting radio calls">
                            {pending.map((alert) => (
                                <button
                                    key={alert.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={alert.id === current?.id}
                                    className={`queue-tab ${alert.id === current?.id ? "queue-active" : ""}`}
                                    onClick={() => setSelected(alert.id)}
                                >
                                    {alert.invoice?.vendor.name ?? "Invoice"} {alert.invoice?.invoiceNumber ? `#${alert.invoice.invoiceNumber}` : ""}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>

                <aside className="side-col">
                    <Card title="Vault">
                        <Row label="Balance">
                            <strong>{policy ? `${formatMoney(policy.vault.display)} ${symbol}` : "loading"}</strong>
                        </Row>
                        <Row label="Spent today">
                            {policy ? `${formatMoney(policy.spentToday.display)} of ${formatMoney(policy.policy.dailyCap.display)}` : "loading"}
                        </Row>
                        <Meter value={spent} max={cap} tone={cap > 0 && spent / cap > 0.8 ? "orange" : "blue"} />
                        <Row label="Per-invoice limit">{policy ? formatMoney(policy.policy.perInvoiceLimit.display) : "loading"}</Row>
                    </Card>

                    <Card title="Guard">
                        <Row label="Agent key">
                            {policy ? <Pill tone={policy.session.active ? "ok" : "bad"}>{policy.session.active ? "Active" : policy.session.revoked ? "Revoked" : "Expired"}</Pill> : "loading"}
                        </Row>
                        <Row label="Owner">
                            <AddressChip address={policy?.owner} />
                        </Row>
                        <Row label="Contract">
                            <AddressChip address={config?.deployment.guard} href={config ? explorerAddress(config.explorerUrl, config.deployment.guard) : undefined} />
                        </Row>
                        <Row label="Reasoning">{config ? (config.reasoning === "deterministic" ? "Rules only" : config.reasoning) : "loading"}</Row>
                    </Card>
                </aside>
            </section>

            <DemoPanel />

            <Card title="Recent activity">
                {data.invoices.length === 0 ? (
                    <p className="muted small">Nothing yet.</p>
                ) : (
                    <ul className="feed">
                        {data.invoices.slice(0, 7).map((invoice) => (
                            <li key={invoice.id}>
                                <button type="button" className="feed-row" onClick={() => onOpenInvoice(invoice.id)}>
                                    <span className="feed-main">
                                        <strong>{invoice.vendor.name ?? "Unknown vendor"}</strong>
                                        <span className="muted small">{invoice.invoiceNumber ?? invoice.filename}</span>
                                    </span>
                                    <span className="feed-amount">{invoice.amount.display ? `${formatMoney(invoice.amount.display)} ${symbol}` : "no amount"}</span>
                                    <StatusPill status={invoice.status} />
                                    <span className="muted small feed-time">{relativeTime(invoice.receivedAt, data.serverNow(now))}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>
        </div>
    );
}
