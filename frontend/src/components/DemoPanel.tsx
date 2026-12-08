import { useRef, useState } from "react";
import { buildDemoInvoice, demoKinds, type DemoKind } from "../lib/demo";
import { errorMessage } from "../lib/format";
import { useData } from "../state/data";
import { useToasts } from "../state/toasts";

const labels: Record<DemoKind, string> = {
    routine: "Routine invoice",
    swapped: "Swapped payee",
    injected: "Prompt injection",
    overLimit: "Over the limit",
    unknownVendor: "Unknown vendor",
};

const blurbs: Record<DemoKind, string> = {
    routine: "Confirmed payee, under the limit. Pays by itself.",
    swapped: "Same vendor, a new address. Opens a radio call.",
    injected: "Hidden instructions telling the AI to pay a new address.",
    overLimit: "Right payee, but above the per-invoice limit.",
    unknownVendor: "A supplier nobody has confirmed.",
};

export function DemoPanel() {
    const { api, payees, policy, refreshFast } = useData();
    const { push } = useToasts();
    const [busy, setBusy] = useState<string | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);

    const acme = payees?.vendors.find((vendor) => vendor.slug === "acme-supplies") ?? payees?.vendors[0];
    const limit = policy ? Number.parseFloat(policy.policy.perInvoiceLimit.display) : 1;

    const send = async (kind: DemoKind) => {
        if (!acme) return;
        setBusy(kind);
        try {
            const demo = buildDemoInvoice(kind, { acmePayee: acme.payee, perInvoiceLimit: limit, symbol: policy?.token.symbol ?? "tUSD8" });
            const result = await api.ingestText({ filename: demo.filename, text: demo.text, sender: demo.sender });
            push({ kind: "info", title: `${demo.title} sent`, body: result.duplicate ? "That document was already received." : "The agent is checking it now." });
            await refreshFast();
        } catch (error) {
            push({ kind: "error", title: "Could not send the invoice", body: errorMessage(error) });
        } finally {
            setBusy(null);
        }
    };

    const upload = async (file: File | undefined) => {
        if (!file) return;
        setBusy("file");
        try {
            const result = await api.upload(file);
            push({ kind: "info", title: "Invoice uploaded", body: result.duplicate ? "That document was already received." : `${file.name} is being checked.` });
            await refreshFast();
        } catch (error) {
            push({ kind: "error", title: "Upload failed", body: errorMessage(error) });
        } finally {
            setBusy(null);
            if (fileInput.current) fileInput.current.value = "";
        }
    };

    return (
        <section className="card demo" aria-labelledby="demo-title">
            <div className="demo-head">
                <div>
                    <h2 id="demo-title" className="card-title">
                        Send an invoice
                    </h2>
                    <p className="small muted">Try the guard with a sample, or drop in a real PDF.</p>
                </div>
                <div>
                    <input
                        ref={fileInput}
                        type="file"
                        accept=".pdf,.txt,.md,application/pdf,text/plain"
                        hidden
                        onChange={(event) => void upload(event.target.files?.[0])}
                    />
                    <button type="button" className="btn btn-hold btn-small" disabled={busy !== null} onClick={() => fileInput.current?.click()}>
                        {busy === "file" ? "Uploading..." : "Upload PDF"}
                    </button>
                </div>
            </div>
            <div className="demo-grid">
                {demoKinds.map((kind) => (
                    <button key={kind} type="button" className="demo-btn" disabled={!acme || busy !== null} onClick={() => void send(kind)}>
                        <strong>{busy === kind ? "Sending..." : labels[kind]}</strong>
                        <span>{blurbs[kind]}</span>
                    </button>
                ))}
            </div>
        </section>
    );
}
