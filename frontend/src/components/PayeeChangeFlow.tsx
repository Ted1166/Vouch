import { formatCountdown } from "../lib/format";
import { useNow } from "../lib/clock";
import type { InvoiceView } from "../lib/types";
import { useData } from "../state/data";
import { useWallet } from "../state/wallet";

interface Step {
    key: string;
    title: string;
    text: string;
    done: boolean;
    action?: { label: string; run: () => Promise<boolean>; disabled?: boolean };
    extra?: string;
}

export function PayeeChangeFlow({ invoice }: { invoice: InvoiceView }) {
    const { payees, chainNow, api } = useData();
    const wallet = useWallet();
    const now = useNow(1000);

    const vendor = payees?.vendors.find((entry) => entry.vendorId.toLowerCase() === invoice.vendor.id?.toLowerCase());
    const claimed = invoice.claimedPayee?.toLowerCase();

    if (!vendor || !claimed || !invoice.vendor.id) {
        return (
            <div className="flow flow-empty">
                <p className="small muted">
                    This vendor is not in the approved list, so there is nothing to confirm yet. Add the vendor to the agent's vendor file first, then confirm its payee here.
                </p>
            </div>
        );
    }

    const vendorId = invoice.vendor.id;
    const isActive = vendor.payee.toLowerCase() === claimed;
    const isPending = vendor.pendingPayee.toLowerCase() === claimed;
    const remaining = isPending ? Math.max(0, vendor.pendingEligibleAt - chainNow(now)) : 0;
    const released = invoice.status === "released";
    const canAct = wallet.isOwner && !wallet.wrongNetwork;
    const injected = invoice.findings.some((finding) => finding.code === "injection_signals");
    const refreshInvoice = async () => {
        await api.sync(invoice.id).catch(() => undefined);
    };

    const steps: Step[] = [
        {
            key: "propose",
            title: "Propose this address",
            text: "Registers the address on chain as a pending payee. Nothing can be paid to it yet.",
            done: isPending || isActive,
            action: {
                label: "Propose payee",
                disabled: !canAct,
                run: () => wallet.runTx("Propose payee", (client) => client.proposePayee(vendorId, invoice.claimedPayee as `0x${string}`)),
            },
        },
        {
            key: "lock",
            title: "Wait out the time lock",
            text: "A cooling-off period that gives you time to catch a fraudulent change.",
            done: isActive || (isPending && remaining <= 0),
            extra: isPending && remaining > 0 ? `${formatCountdown(remaining)} left` : undefined,
        },
        {
            key: "confirm",
            title: "Confirm the payee",
            text: "Makes the address the vendor's confirmed payee.",
            done: isActive,
            action: {
                label: "Confirm payee",
                disabled: !canAct || !isPending || remaining > 0,
                run: () => wallet.runTx("Confirm payee", (client) => client.confirmPayee(vendorId)),
            },
        },
        {
            key: "release",
            title: "Release the held payment",
            text: "The contract now pays the held invoice to the confirmed payee.",
            done: released,
            action: {
                label: "Release payment",
                disabled: !canAct || !isActive,
                run: () => wallet.runTx("Release payment", (client) => client.releaseHold(invoice.invoiceHash), refreshInvoice),
            },
        },
    ];

    const current = steps.findIndex((step) => !step.done);

    return (
        <div className="flow">
            {injected ? (
                <p className="flow-danger" role="alert">
                    This document contained instructions aimed at an AI. Treat its payment address as untrusted, and do not confirm it unless the vendor confirms the same address themselves.
                </p>
            ) : null}
            <p className="flow-warning">
                Before step 1, confirm the new address with the vendor by phone, using a number you already had. Never a number printed on the invoice.
            </p>
            <ol className="stepper">
                {steps.map((step, index) => {
                    const state = step.done ? "done" : index === current ? "current" : "todo";
                    return (
                        <li key={step.key} className={`step step-${state}`}>
                            <span className="step-index" aria-hidden="true">
                                {step.done ? "ok" : index + 1}
                            </span>
                            <div className="step-body">
                                <strong>{step.title}</strong>
                                <span className="small muted">{step.text}</span>
                                {step.extra ? <span className="mono-label orange">{step.extra}</span> : null}
                            </div>
                            {step.action && state === "current" ? (
                                <button type="button" className="btn btn-primary btn-small" disabled={step.action.disabled} onClick={() => void step.action?.run()}>
                                    {step.action.label}
                                </button>
                            ) : null}
                        </li>
                    );
                })}
            </ol>
            {!canAct ? (
                <p className="small muted">
                    {wallet.address ? (wallet.wrongNetwork ? "Switch your wallet to the Vouch network." : "Connect the owner wallet to take these steps.") : "Connect the owner wallet to take these steps."}
                </p>
            ) : null}
        </div>
    );
}
