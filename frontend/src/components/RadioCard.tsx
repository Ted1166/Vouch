import { useState } from "react";
import { formatMoney } from "../lib/format";
import type { AlertWithInvoice, DecisionKind } from "../lib/types";
import { CountdownRing } from "./CountdownRing";
import { FindingList } from "./FindingList";
import { PayeeDiff } from "./PayeeDiff";
import type { Address } from "viem";

export interface RadioCardProps {
    alert: AlertWithInvoice;
    now: number;
    totalSeconds: number;
    confirmedPayee?: Address | undefined;
    previousPayee?: Address | undefined;
    onDecide(decision: DecisionKind): Promise<void>;
}

const decisionLabel: Record<DecisionKind, string> = { pay: "pay", hold: "hold", dispute: "dispute" };

export function RadioCard({ alert, now, totalSeconds, confirmedPayee, previousPayee, onDecide }: RadioCardProps) {
    const [busy, setBusy] = useState<DecisionKind | null>(null);
    const invoice = alert.invoice;
    const pending = alert.status === "pending";
    const remainingMs = pending ? Math.max(0, alert.expiresAt - now) : 0;
    const approved = invoice?.verdict?.code === 0;
    const serious = invoice?.findings.some((finding) => finding.severity === "high") ?? false;

    const decide = async (decision: DecisionKind) => {
        setBusy(decision);
        try {
            await onDecide(decision);
        } finally {
            setBusy(null);
        }
    };

    const vendor = invoice?.vendor.name ?? "An unknown vendor";
    const amount = invoice?.amount.display ? `${formatMoney(invoice.amount.display)} ${invoice.amount.symbol}` : "an unreadable amount";

    return (
        <article className="radio-card" data-urgent={pending && remainingMs <= 10_000} data-pending={pending}>
            <header className="radio-head">
                <span className={`mono-label ${pending ? "orange" : "muted"}`}>{pending ? "INCOMING // RADIO CALL" : "CALL CLOSED"}</span>
                <span className="chip">
                    Invoice {invoice?.invoiceNumber ? `#${invoice.invoiceNumber}` : `ref ${alert.invoiceId}`}
                </span>
            </header>

            <div className="radio-body">
                <CountdownRing remainingMs={remainingMs} totalMs={totalSeconds * 1000} active={pending} />
                <div className="radio-copy">
                    <h2 className="radio-title">
                        {vendor} is asking for <span className="nowrap">{amount}</span>
                    </h2>
                    <p className="radio-message">{alert.message}</p>
                </div>
            </div>

            {invoice ? (
                <>
                    <PayeeDiff confirmed={confirmedPayee} claimed={invoice.claimedPayee} previous={previousPayee} />
                    <FindingList findings={invoice.findings} />
                </>
            ) : null}

            {pending ? (
                <>
                    <div className="radio-actions">
                        <button type="button" className={`btn ${approved && serious ? "btn-warn" : "btn-primary"}`} disabled={busy !== null} onClick={() => decide("pay")}>
                            {busy === "pay" ? "Sending..." : approved ? (serious ? "Pay anyway" : "Pay now") : "Ask to pay"}
                        </button>
                        <button type="button" className="btn btn-hold" disabled={busy !== null} onClick={() => decide("hold")}>
                            {busy === "hold" ? "Holding..." : "Hold"}
                        </button>
                        <button type="button" className="btn btn-danger" disabled={busy !== null} onClick={() => decide("dispute")}>
                            {busy === "dispute" ? "Disputing..." : "Dispute"}
                        </button>
                    </div>
                    <p className="fine">
                        {approved && serious
                            ? "The contract would allow this payment, but the checks found serious warnings. Only pay if you have verified the document yourself. If you do nothing, Hold fires when the clock reaches zero."
                            : approved
                                ? "The contract approves this payment. If you do nothing, Hold fires automatically when the clock reaches zero."
                                : "The contract will only pay a confirmed payee. Choosing pay holds this invoice and asks you to confirm the payee with your wallet. If you do nothing, Hold fires at zero."}
                    </p>
                </>
            ) : (
                <p className="resolution">
                    {alert.decision ? (
                        <>
                            Resolved: <strong>{decisionLabel[alert.decision]}</strong>
                            {alert.decidedBy === "timeout" ? " (nobody answered in time, safe default applied)" : " (you decided)"}
                        </>
                    ) : (
                        "Resolved."
                    )}
                </p>
            )}
        </article>
    );
}
