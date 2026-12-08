import { useEffect, useState } from "react";
import { 
    formatDateTime, 
    formatMoney, 
    holdReasonLabel, 
    decisionTone, 
    errorMessage, 
    shortHash
 } from "../lib/format";
import type { InvoiceDetail, InvoiceView, ReceiptView } from "../lib/types";
import { useData } from "../state/data";
import { useToasts } from "../state/toasts";
import { useWallet } from "../state/wallet";
import { AddressChip, explorerAddress, explorerTx } from "./Address";
import { FindingList } from "./FindingList";
import { PayeeChangeFlow } from "./PayeeChangeFlow";
import { PayeeDiff } from "./PayeeDiff";
import { Pill, StatusPill } from "./Pill";

export function InvoiceDrawer({ invoiceId, onClose }: { invoiceId: number; onClose(): void }) {
    const { api, invoices, payees, config, refresh } = useData();
    const wallet = useWallet();
    const { push } = useToasts();
    const [detail, setDetail] = useState<InvoiceDetail | undefined>(undefined);
    const [trail, setTrail] = useState<ReceiptView[]>([]);
    const [loadError, setLoadError] = useState<string | undefined>(undefined);

    const live: InvoiceView | undefined = invoices.find((entry) => entry.id === invoiceId) ?? detail?.invoice;
    const status = live?.status;

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const [d, r] = await Promise.all([api.invoice(invoiceId), api.invoiceReceipts(invoiceId).catch(() => ({ receipts: [] }))]);
                if (!cancelled) {
                    setDetail(d);
                    setTrail(r.receipts);
                    setLoadError(undefined);
                }
            } catch (error) {
                if (!cancelled) setLoadError(errorMessage(error));
            }
        };
        void load();
        const id = setInterval(() => void load(), 4000);
        return () => {
            cancelled = true;
            clearInterval(id);
        };
    }, [api, invoiceId, status]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const invoice = live;
    const vendor = invoice ? payees?.vendors.find((entry) => entry.vendorId.toLowerCase() === invoice.vendor.id?.toLowerCase()) : undefined;
    const canAct = wallet.isOwner && !wallet.wrongNetwork;
    const explorer = config?.explorerUrl ?? null;

    const needsConfirmFlow =
        invoice !== undefined &&
        (invoice.status === "held" || invoice.status === "needs_owner") &&
        (invoice.verdict?.name === "PayeeMismatch" || invoice.verdict?.name === "NoActivePayee");
    const canRelease = invoice !== undefined && (invoice.status === "held" || invoice.status === "needs_owner") && !needsConfirmFlow;
    const canDispute = invoice !== undefined && (invoice.status === "held" || invoice.status === "needs_owner");

    const sync = async () => {
        await api.sync(invoiceId).catch(() => undefined);
        await refresh();
    };

    const retry = async () => {
        try {
            await api.retry(invoiceId);
            push({ kind: "info", title: "Retrying", body: "The agent will check this invoice again." });
            await refresh();
        } catch (error) {
            push({ kind: "error", title: "Could not retry", body: errorMessage(error) });
        }
    };

    return (
        <div className="drawer-wrap" role="dialog" aria-modal="true" aria-label="Invoice details">
            <button type="button" className="drawer-scrim" aria-label="Close details" onClick={onClose} />
            <aside className="drawer">
                <header className="drawer-head">
                    <div>
                        <p className="mono-label muted">INVOICE {invoice?.invoiceNumber ? `// ${invoice.invoiceNumber}` : `// REF ${invoiceId}`}</p>
                        <h2 className="drawer-title">
                            {invoice?.vendor.name ?? "Unknown vendor"}
                            {invoice?.amount.display ? <span className="drawer-amount"> {formatMoney(invoice.amount.display)} {invoice.amount.symbol}</span> : null}
                        </h2>
                    </div>
                    <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
                        Close
                    </button>
                </header>

                {loadError && !invoice ? <p className="notice notice-bad">{loadError}</p> : null}

                {invoice ? (
                    <div className="drawer-body">
                        <div className="drawer-status">
                            <StatusPill status={invoice.status} />
                            {invoice.holdReason ? <Pill tone="warn">{holdReasonLabel(invoice.holdReason)}</Pill> : null}
                            {invoice.txHash ? (
                                <a className="small" href={explorerTx(explorer, invoice.txHash)} target="_blank" rel="noreferrer">
                                    Transaction {shortHash(invoice.txHash)}
                                </a>
                            ) : null}
                        </div>

                        {invoice.error ? <p className="notice notice-bad">{invoice.error.split("\n")[0]}</p> : null}

                        <section className="drawer-section">
                            <h3 className="section-title">Payee</h3>
                            <PayeeDiff confirmed={vendor?.payee} claimed={invoice.claimedPayee} previous={vendor?.previousPayee} />
                        </section>

                        <section className="drawer-section">
                            <h3 className="section-title">What the checks found</h3>
                            <FindingList findings={invoice.findings} />
                            {invoice.verdict ? (
                                <p className="small muted">
                                    Contract pre-check: <strong>{invoice.verdict.name}</strong>
                                </p>
                            ) : null}
                        </section>

                        {needsConfirmFlow ? (
                            <section className="drawer-section">
                                <h3 className="section-title">Confirm the new payee</h3>
                                <PayeeChangeFlow invoice={invoice} />
                            </section>
                        ) : null}

                        {canRelease || canDispute || invoice.status === "dispute_requested" || ["error", "agent_blocked", "needs_review"].includes(invoice.status) ? (
                            <section className="drawer-section">
                                <h3 className="section-title">Actions</h3>
                                <div className="action-row">
                                    {canRelease ? (
                                        <button
                                            type="button"
                                            className="btn btn-primary btn-small"
                                            disabled={!canAct}
                                            onClick={() => void wallet.runTx("Release payment", (client) => client.releaseHold(invoice.invoiceHash), sync)}
                                        >
                                            Release payment
                                        </button>
                                    ) : null}
                                    {canDispute ? (
                                        <button
                                            type="button"
                                            className="btn btn-danger btn-small"
                                            disabled={!canAct}
                                            onClick={() => void wallet.runTx("Record dispute", (client) => client.disputeHold(invoice.invoiceHash), sync)}
                                        >
                                            Dispute on chain
                                        </button>
                                    ) : null}
                                    {invoice.status === "dispute_requested" ? (
                                        <button
                                            type="button"
                                            className="btn btn-danger btn-small"
                                            disabled={!canAct}
                                            onClick={() => void wallet.runTx("Record dispute", (client) => client.disputeHold(invoice.invoiceHash), sync)}
                                        >
                                            Record the dispute on chain
                                        </button>
                                    ) : null}
                                    {["error", "agent_blocked", "needs_review"].includes(invoice.status) ? (
                                        <button type="button" className="btn btn-hold btn-small" onClick={() => void retry()}>
                                            Retry
                                        </button>
                                    ) : null}
                                </div>
                                {(canRelease || canDispute || invoice.status === "dispute_requested") && !canAct ? (
                                    <p className="small muted">Connect the owner wallet to act. These steps need the owner's signature.</p>
                                ) : null}
                            </section>
                        ) : null}

                        <section className="drawer-section">
                            <h3 className="section-title">Details</h3>
                            <dl className="facts">
                                <dt>Sender</dt>
                                <dd>{invoice.sender ?? "unknown"}</dd>
                                <dt>Due</dt>
                                <dd>{invoice.dueDate ?? "not stated"}</dd>
                                <dt>Document hash</dt>
                                <dd>
                                    <AddressChip address={invoice.invoiceHash} />
                                </dd>
                                <dt>Vendor id</dt>
                                <dd>
                                    <AddressChip address={invoice.vendor.id} />
                                </dd>
                                <dt>Guard contract</dt>
                                <dd>
                                    <AddressChip address={config?.deployment.guard} href={config ? explorerAddress(explorer, config.deployment.guard) : undefined} />
                                </dd>
                            </dl>
                        </section>

                        <section className="drawer-section">
                            <h3 className="section-title">On-chain receipts</h3>
                            {trail.length === 0 ? (
                                <p className="small muted">Nothing recorded on chain for this invoice yet.</p>
                            ) : (
                                <ul className="trail">
                                    {trail.map((receipt) => (
                                        <li key={receipt.id}>
                                            <Pill tone={decisionTone(receipt.decision)}>{receipt.decision}</Pill>
                                            <span className="small muted">receipt #{receipt.id}</span>
                                            <span className="small muted">{formatDateTime(receipt.timestamp * 1000)}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        {detail ? (
                            <>
                                <section className="drawer-section">
                                    <h3 className="section-title">Activity</h3>
                                    <ul className="timeline">
                                        {detail.events.map((event) => (
                                            <li key={event.id}>
                                                <span className="timeline-dot" aria-hidden="true" />
                                                <span className="timeline-kind">{event.kind.replace(/_/g, " ")}</span>
                                                <span className="small muted">{formatDateTime(event.at)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                                <section className="drawer-section">
                                    <h3 className="section-title">Document as the agent read it</h3>
                                    <pre className="doc">{detail.documentPreview}</pre>
                                </section>
                            </>
                        ) : null}
                    </div>
                ) : (
                    <p className="muted drawer-body">Loading...</p>
                )}
            </aside>
        </div>
    );
}
