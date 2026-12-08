import { useState } from "react";
import { isAddress } from "viem";
import { AddressChip, explorerAddress } from "../components/Address";
import { Card, Empty, Row } from "../components/Card";
import { Pill } from "../components/Pill";
import { useNow } from "../lib/clock";
import { formatCountdown, formatDateTime, formatDuration, formatMoney } from "../lib/format";
import { ZERO_ADDRESS, type VendorView } from "../lib/types";
import { useData } from "../state/data";
import { useWallet } from "../state/wallet";

function VendorCard({ vendor }: { vendor: VendorView }) {
    const { chainNow, config, policy } = useData();
    const wallet = useWallet();
    const now = useNow(1000);
    const [proposal, setProposal] = useState("");

    const hasPayee = vendor.payee.toLowerCase() !== ZERO_ADDRESS;
    const hasPending = vendor.pendingPayee.toLowerCase() !== ZERO_ADDRESS;
    const remaining = hasPending ? Math.max(0, vendor.pendingEligibleAt - chainNow(now)) : 0;
    const canAct = wallet.isOwner && !wallet.wrongNetwork;
    const valid = isAddress(proposal, { strict: false });
    const explorer = config?.explorerUrl ?? null;

    return (
        <article className="card vendor">
            <header className="card-head">
                <div>
                    <h2 className="card-title">{vendor.displayName}</h2>
                    <p className="small muted">{vendor.domains.join(", ") || "no sender domains on file"}</p>
                </div>
                {hasPayee ? <Pill tone="ok">Confirmed</Pill> : <Pill tone="warn">No payee</Pill>}
            </header>

            <Row label="Confirmed payee">
                <AddressChip address={hasPayee ? vendor.payee : null} href={hasPayee ? explorerAddress(explorer, vendor.payee) : undefined} />
            </Row>
            <Row label="Since">{hasPayee && vendor.activatedAt > 0 ? formatDateTime(vendor.activatedAt * 1000) : "never"}</Row>
            <Row label="Previous payee">
                <AddressChip address={vendor.previousPayee.toLowerCase() === ZERO_ADDRESS ? null : vendor.previousPayee} />
            </Row>
            <Row label="Identity check">{vendor.payeeVerified ? <Pill tone="ok">Verified</Pill> : <span className="muted">Not verified</span>}</Row>
            <Row label="Per-invoice limit">{formatMoney(vendor.effectiveLimitDisplay)}</Row>

            {hasPending ? (
                <div className="pending">
                    <p className="mono-label orange">PENDING CHANGE</p>
                    <AddressChip address={vendor.pendingPayee} full />
                    <p className="small">
                        {remaining > 0 ? (
                            <>
                                Time lock: <strong>{formatCountdown(remaining)}</strong> left before it can be confirmed.
                            </>
                        ) : (
                            "The time lock has finished. The owner can confirm it now."
                        )}
                    </p>
                    <div className="action-row">
                        <button type="button" className="btn btn-primary btn-small" disabled={!canAct || remaining > 0} onClick={() => void wallet.runTx("Confirm payee", (client) => client.confirmPayee(vendor.vendorId))}>
                            Confirm payee
                        </button>
                        <button type="button" className="btn btn-hold btn-small" disabled={!canAct} onClick={() => void wallet.runTx("Cancel proposal", (client) => client.cancelPayee(vendor.vendorId))}>
                            Cancel
                        </button>
                    </div>
                </div>
            ) : null}

            <form
                className="propose"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!valid) return;
                    void wallet.runTx("Propose payee", (client) => client.proposePayee(vendor.vendorId, proposal as `0x${string}`)).then((ok) => ok && setProposal(""));
                }}
            >
                <label className="field-label" htmlFor={`propose-${vendor.slug}`}>
                    Propose a new payee address
                </label>
                <div className="field-row">
                    <input
                        id={`propose-${vendor.slug}`}
                        className="input mono"
                        placeholder="0x..."
                        value={proposal}
                        onChange={(event) => setProposal(event.target.value.trim())}
                        spellCheck={false}
                        autoComplete="off"
                        aria-invalid={proposal.length > 0 && !valid}
                    />
                    <button type="submit" className="btn btn-primary btn-small" disabled={!canAct || !valid}>
                        Propose
                    </button>
                </div>
                <p className="small muted">
                    A new address waits out a {policy ? formatDuration(policy.policy.timelock) : "time lock"} cooling-off period before it can be confirmed.
                </p>
            </form>

            {hasPayee ? (
                <button type="button" className="link-danger" disabled={!canAct} onClick={() => void wallet.runTx("Remove payee", (client) => client.removePayee(vendor.vendorId))}>
                    Remove confirmed payee
                </button>
            ) : null}
        </article>
    );
}

export function PayeesPage() {
    const { payees } = useData();
    const wallet = useWallet();
    return (
        <div className="page">
            <div className="page-head">
                <h1 className="page-title">Payees</h1>
                <p className="muted">
                    Only a confirmed payee can receive money. Changing one takes a proposal, a time lock and the owner's wallet.
                    {!wallet.isOwner ? " Connect the owner wallet to make changes." : ""}
                </p>
            </div>
            {!payees ? (
                <Empty title="Loading vendors" />
            ) : payees.vendors.length === 0 ? (
                <Empty title="No vendors yet">Add vendors to the agent's vendor file.</Empty>
            ) : (
                <div className="vendor-grid">
                    {payees.vendors.map((vendor) => (
                        <VendorCard key={vendor.slug} vendor={vendor} />
                    ))}
                </div>
            )}
        </div>
    );
}
