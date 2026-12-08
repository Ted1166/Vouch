import { useMemo, useState } from "react";
import { Card, Empty } from "../components/Card";
import { InvoiceDrawer } from "../components/InvoiceDrawer";
import { StatusPill } from "../components/Pill";
import { useNow } from "../lib/clock";
import { formatMoney, holdReasonLabel, needsAttention, relativeTime, shortAddress } from "../lib/format";
import { useData } from "../state/data";

type Filter = "all" | "attention" | "paid" | "held";

const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "attention", label: "Needs attention" },
    { id: "paid", label: "Paid" },
    { id: "held", label: "Held" },
];

export function InvoicesPage({ selectedId, onSelect }: { selectedId: number | undefined; onSelect(id: number | undefined): void }) {
    const { invoices, serverNow, config } = useData();
    const now = useNow(1000);
    const [filter, setFilter] = useState<Filter>("all");

    const rows = useMemo(() => {
        switch (filter) {
            case "attention":
                return invoices.filter((invoice) => needsAttention(invoice.status));
            case "paid":
                return invoices.filter((invoice) => invoice.status === "paid" || invoice.status === "released");
            case "held":
                return invoices.filter((invoice) => ["held", "needs_owner", "dispute_requested", "disputed", "expired"].includes(invoice.status));
            default:
                return invoices;
        }
    }, [invoices, filter]);

    const symbol = config?.token.symbol ?? "tUSD8";

    return (
        <div className="page">
            <Card
                title="Invoices"
                aside={
                    <div className="chips" role="group" aria-label="Filter invoices">
                        {filters.map((item) => (
                            <button key={item.id} type="button" className={`chip-btn ${filter === item.id ? "chip-on" : ""}`} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                                {item.label}
                            </button>
                        ))}
                    </div>
                }
            >
                {rows.length === 0 ? (
                    <Empty title="No invoices here">Send a sample from the Radio page, or upload a PDF.</Empty>
                ) : (
                    <div className="table-wrap">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Vendor</th>
                                    <th>Invoice</th>
                                    <th className="num">Amount</th>
                                    <th>Pay to</th>
                                    <th>Status</th>
                                    <th>Received</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((invoice) => (
                                    <tr key={invoice.id} className="table-row" tabIndex={0} onClick={() => onSelect(invoice.id)} onKeyDown={(event) => event.key === "Enter" && onSelect(invoice.id)}>
                                        <td>
                                            <strong>{invoice.vendor.name ?? "Unknown vendor"}</strong>
                                        </td>
                                        <td className="muted">{invoice.invoiceNumber ?? invoice.filename}</td>
                                        <td className="num">{invoice.amount.display ? `${formatMoney(invoice.amount.display)} ${symbol}` : "none"}</td>
                                        <td className="mono small">{shortAddress(invoice.claimedPayee)}</td>
                                        <td>
                                            <StatusPill status={invoice.status} />
                                            {invoice.holdReason ? <span className="muted small hold-reason"> {holdReasonLabel(invoice.holdReason)}</span> : null}
                                        </td>
                                        <td className="muted small">{relativeTime(invoice.receivedAt, serverNow(now))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
            {selectedId !== undefined ? <InvoiceDrawer invoiceId={selectedId} onClose={() => onSelect(undefined)} /> : null}
        </div>
    );
}
