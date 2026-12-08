import type { Api } from "../src/lib/api";
import type { AlertWithInvoice, ConfigView, InvoiceView, PayeesView, PolicyView } from "../src/lib/types";

export const ACME = "0x67C1212AA4965f2678E535FbbAD2c62C0F583e58" as const;
export const OTHER = "0x00000000000000000000000000000000000a11ce" as const;
export const OWNER = "0x2ec236a1e06715712749BCA3c7D242c3b9caE6D7" as const;
export const AGENT = "0x801642fBE108c9b14b83312b72A61C00a7Aa67E8" as const;
const GUARD = "0x02A8AdD3ECAE73Adb908048E70A9fe18156B3785" as const;
export const VENDOR_ID = "0x961be99e81eb39779295a9abd33d8cd379a16aae6914c3b17dac2bc2ca7e5c5c" as const;

export const config: ConfigView = {
    chainId: 44005,
    chainName: "QDay Aevum Testnet",
    explorerUrl: "https://explorer-test.qday.info",
    deployment: {
        chainId: 44005,
        deployer: OWNER,
        token: "0x456569838f1d43009A91ebA4263147Afd7233483",
        guard: GUARD,
        sessionKeys: "0x2D101FaFb24C660Bfef07fd3106Caf1074C80bF7",
        receipts: "0xEF650672437A97A7b987984239064D502F56272d",
        identityAdapter: "0x8de977504d2bfF46ecfD153B10cdb9F22715F988",
        identityRegistry: "0x0000000000000000000000000000000000000000",
    },
    token: { address: "0x456569838f1d43009A91ebA4263147Afd7233483", symbol: "tUSD8", decimals: 6 },
    agentAddress: AGENT,
    alertSeconds: 60,
    reasoning: "deterministic",
    serverTime: 1_000_000,
};

export const policy: PolicyView = {
    owner: OWNER,
    paused: false,
    policy: {
        perInvoiceLimit: { units: "1000000", display: "1" },
        dailyCap: { units: "3000000", display: "3" },
        timelock: 60,
        holdWindow: 86400,
        requireVerifiedPayee: false,
    },
    vault: { units: "4900000", display: "4.9" },
    spentToday: { units: "100000", display: "0.1" },
    remainingToday: { units: "2900000", display: "2.9" },
    session: {
        address: AGENT,
        active: true,
        revoked: false,
        expiresAt: 1_796_629_664,
        canPay: true,
        canHold: true,
        spendCap: { units: "5000000", display: "5" },
        spent: { units: "100000", display: "0.1" },
    },
    token: config.token,
};

export const payees: PayeesView = {
    chainTime: 1_000,
    vendors: [
        {
            slug: "acme-supplies",
            vendorId: VENDOR_ID,
            displayName: "Acme Supplies",
            domains: ["acme-supplies.example"],
            payee: ACME,
            pendingPayee: "0x0000000000000000000000000000000000000000",
            previousPayee: "0x0000000000000000000000000000000000000000",
            activatedAt: 900,
            pendingEligibleAt: 0,
            timelockRemaining: 0,
            payeeVerified: false,
            effectiveLimit: "1000000",
            effectiveLimitDisplay: "1",
        },
    ],
};

export function invoice(overrides: Partial<InvoiceView> = {}): InvoiceView {
    return {
        id: 2,
        invoiceHash: "0xffb26eab4d1001f4923affcbd0f45f38a5846acc6e95e017ef2c4236890eb6c2",
        filename: "live-2.txt",
        sender: "billing@acme-supplies.example",
        status: "awaiting_decision",
        vendor: { slug: "acme-supplies", id: VENDOR_ID, name: "Acme Supplies" },
        invoiceNumber: "LIVE-2",
        amount: { text: "0.10", units: "100000", display: "0.1", symbol: "tUSD8" },
        currency: "USD",
        claimedPayee: OTHER,
        dueDate: "2026-12-20",
        findings: [
            { code: "payee_mismatch", severity: "high", title: "Payee address differs from the confirmed payee", detail: "confirmed 0x67C1...3e58, invoice asks for 0x0000...11ce" },
        ],
        verdict: { code: 5, name: "PayeeMismatch" },
        holdReason: null,
        explanation: "Invoice #LIVE-2 from Acme Supplies for 0.10 tUSD8: Payee address differs. Pay, hold or dispute? 60s.",
        txHash: null,
        txUrl: null,
        error: null,
        receivedAt: 999_000,
        updatedAt: 999_500,
        alert: null,
        ...overrides,
    };
}

export function pendingAlert(overrides: Partial<AlertWithInvoice> = {}): AlertWithInvoice {
    return {
        id: 1,
        invoiceId: 2,
        status: "pending",
        decision: null,
        decidedBy: null,
        decidedAt: null,
        createdAt: 1_000_000,
        expiresAt: 1_042_000,
        secondsLeft: 42,
        message: "Invoice #LIVE-2 from Acme Supplies for 0.10 tUSD8: Payee address differs from the confirmed payee. Pay, hold or dispute? 60s.",
        invoice: invoice(),
        ...overrides,
    };
}

export function fakeApi(overrides: Partial<Api> = {}): Api {
    const base = {
        baseUrl: "http://agent.test",
        config: async () => config,
        policy: async () => policy,
        payees: async () => payees,
        invoices: async () => ({ serverTime: 1_000_000, invoices: [] }),
        invoice: async () => ({ serverTime: 1_000_000, invoice: invoice(), events: [], documentPreview: "" }),
        invoiceReceipts: async () => ({ receipts: [] }),
        alerts: async () => ({ serverTime: 1_000_000, alerts: [] }),
        receipts: async () => ({ receipts: [], total: "0" }),
        decide: async () => ({ applied: true, alert: pendingAlert({ status: "decided", decision: "hold" }), invoice: invoice({ status: "held" }) }),
        ingestText: async () => ({ duplicate: false, invoice: invoice() }),
        upload: async () => ({ duplicate: false, invoice: invoice() }),
        retry: async () => ({ invoice: invoice() }),
        sync: async () => ({ changed: false, invoice: invoice() }),
        streamUrl: () => "http://agent.test/api/stream",
    } satisfies Api;
    return { ...base, ...overrides };
}
