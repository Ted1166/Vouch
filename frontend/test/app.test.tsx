import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App, { parseRoute } from "../src/App";
import { fakeApi, invoice, pendingAlert } from "./fixtures";

beforeEach(() => {
    window.location.hash = "";
});

async function bootFinished() {
    await waitFor(() => expect(screen.queryByText("SYS_BOOT // VOUCH_LEVEL_ALPHA")).toBeNull(), { timeout: 4000 });
}

describe("parseRoute", () => {
    it("reads the page and an optional invoice id from the hash", () => {
        expect(parseRoute("")).toEqual({ page: "radio", param: undefined });
        expect(parseRoute("#invoices")).toEqual({ page: "invoices", param: undefined });
        expect(parseRoute("#invoices/12")).toEqual({ page: "invoices", param: 12 });
        expect(parseRoute("#policy")).toEqual({ page: "policy", param: undefined });
        expect(parseRoute("#nonsense/5")).toEqual({ page: "radio", param: 5 });
        expect(parseRoute("#invoices/abc")).toEqual({ page: "invoices", param: undefined });
    });
});

describe("App", () => {
    it("shows the boot screen and then the all clear state", async () => {
        render(<App api={fakeApi()} />);
        expect(screen.getByText("SYS_BOOT // VOUCH_LEVEL_ALPHA")).toBeInTheDocument();
        expect(await screen.findByText("All clear", {}, { timeout: 4000 })).toBeInTheDocument();
        expect(screen.getByText(/WATCHING \/\/ 60S WINDOW ARMED/)).toBeInTheDocument();
        await bootFinished();
        expect(screen.getByRole("button", { name: "Connect wallet" })).toBeInTheDocument();
    });

    it("raises the radio card when an alert is pending and sends the decision", async () => {
        const decide = vi.fn(async () => ({ applied: true, alert: pendingAlert({ status: "decided", decision: "hold" }), invoice: invoice({ status: "held" }) }));
        const api = fakeApi({
            alerts: async () => ({ serverTime: 1_000_000, alerts: [pendingAlert()] }),
            invoices: async () => ({ serverTime: 1_000_000, invoices: [invoice()] }),
            decide,
        });
        render(<App api={api} />);
        expect(await screen.findByText("INCOMING // RADIO CALL", {}, { timeout: 4000 })).toBeInTheDocument();
        await bootFinished();
        expect(screen.getByRole("link", { name: /Radio/ })).toHaveTextContent("1");
        fireEvent.click(screen.getByRole("button", { name: "Hold" }));
        await waitFor(() => expect(decide).toHaveBeenCalledWith(1, "hold"));
    });

    it("tells the user when the agent cannot be reached", async () => {
        const down = async () => {
            throw new Error("Cannot reach the Vouch agent at http://agent.test");
        };
        const api = fakeApi({ config: down, policy: down, payees: down, invoices: down, alerts: down, receipts: down });
        render(<App api={api} />);
        expect(await screen.findByText(/Cannot reach the Vouch agent\./, {}, { timeout: 4000 })).toBeInTheDocument();
        expect(screen.getByText("AGENT OFFLINE")).toBeInTheDocument();
    });

    it("opens the invoice list and an invoice drawer from the hash", async () => {
        window.location.hash = "#invoices/2";
        const api = fakeApi({
            invoices: async () => ({ serverTime: 1_000_000, invoices: [invoice({ status: "held", holdReason: "PayeeChanged" })] }),
        });
        render(<App api={api} />);
        expect(await screen.findByRole("dialog", { name: "Invoice details" }, { timeout: 4000 })).toBeInTheDocument();
        expect(await screen.findByText("Confirm the new payee")).toBeInTheDocument();
        expect(screen.getByText(/confirm the new address with the vendor by phone/i)).toBeInTheDocument();
    });

    it("lists vendors with their confirmed payee on the payees page", async () => {
        window.location.hash = "#payees";
        render(<App api={fakeApi()} />);
        expect(await screen.findByText("Acme Supplies", {}, { timeout: 4000 })).toBeInTheDocument();
        expect(screen.getByText("Confirmed")).toBeInTheDocument();
    });

    it("shows the limits and the agent key on the guard page", async () => {
        window.location.hash = "#policy";
        render(<App api={fakeApi()} />);
        expect(await screen.findByText("Limits enforced by the contract", {}, { timeout: 4000 })).toBeInTheDocument();
        await bootFinished();
        expect(screen.getByRole("button", { name: "Revoke agent key" })).toBeDisabled();
        expect(screen.getByText(/Cannot/)).toBeInTheDocument();
    });
});
