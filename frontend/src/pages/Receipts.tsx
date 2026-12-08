import { AddressChip, explorerAddress } from "../components/Address";
import { Card, Empty } from "../components/Card";
import { Pill } from "../components/Pill";
import { decisionTone, formatDateTime, formatMoney, shortHash } from "../lib/format";
import { formatUnits } from "viem";
import { useData } from "../state/data";

export function ReceiptsPage() {
    const { receipts, receiptTotal, payees, config } = useData();
    const decimals = config?.token.decimals ?? 6;
    const symbol = config?.token.symbol ?? "tUSD8";
    const names = new Map(payees?.vendors.map((vendor) => [vendor.vendorId.toLowerCase(), vendor.displayName]) ?? []);

    return (
        <div className="page">
            <div className="page-head">
                <h1 className="page-title">Receipts</h1>
                <p className="muted">
                    Every decision is written to the chain by the contract itself. {receiptTotal > 0 ? `${receiptTotal} recorded so far.` : ""} Anyone can check them.
                </p>
            </div>
            <Card
                title="On-chain receipts"
                aside={
                    config ? (
                        <a className="small" href={explorerAddress(config.explorerUrl, config.deployment.receipts)} target="_blank" rel="noreferrer">
                            Open the registry on the explorer
                        </a>
                    ) : undefined
                }
            >
                {receipts.length === 0 ? (
                    <Empty title="No receipts yet">Receipts appear as soon as the guard pays or holds an invoice.</Empty>
                ) : (
                    <div className="table-wrap">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Decision</th>
                                    <th>Vendor</th>
                                    <th className="num">Amount</th>
                                    <th>Payee</th>
                                    <th>Acted by</th>
                                    <th>Invoice hash</th>
                                    <th>When</th>
                                </tr>
                            </thead>
                            <tbody>
                                {receipts.map((receipt) => (
                                    <tr key={receipt.id}>
                                        <td className="muted">{receipt.id}</td>
                                        <td>
                                            <Pill tone={decisionTone(receipt.decision)}>{receipt.decision}</Pill>
                                        </td>
                                        <td>{names.get(receipt.vendorId.toLowerCase()) ?? shortHash(receipt.vendorId)}</td>
                                        <td className="num">
                                            {formatMoney(formatUnits(BigInt(receipt.amount), decimals))} {symbol}
                                        </td>
                                        <td>
                                            <AddressChip address={receipt.payee} href={explorerAddress(config?.explorerUrl, receipt.payee)} />
                                        </td>
                                        <td>
                                            <AddressChip address={receipt.actor} />
                                        </td>
                                        <td className="mono small">{shortHash(receipt.invoiceHash)}</td>
                                        <td className="muted small">{formatDateTime(receipt.timestamp * 1000)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}
