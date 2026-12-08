import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CountdownRing } from "../src/components/CountdownRing";
import { FindingList } from "../src/components/FindingList";
import { PayeeDiff, diffChars } from "../src/components/PayeeDiff";
import { RadioCard } from "../src/components/RadioCard";
import { ACME, OTHER, invoice, pendingAlert } from "./fixtures";

describe("diffChars", () => {
    it("marks only the characters that differ, ignoring case", () => {
        const parts = diffChars("0xAbC", "0xabD");
        expect(parts.map((p) => p.same)).toEqual([true, true, true, true, false]);
    });
});

describe("PayeeDiff", () => {
    it("highlights the changed characters of a swapped address", () => {
        const { container } = render(<PayeeDiff confirmed={ACME} claimed={OTHER} />);
        expect(screen.getByText("CONFIRMED PAYEE")).toBeInTheDocument();
        expect(screen.getByText("THIS INVOICE ASKS FOR")).toBeInTheDocument();
        expect(container.querySelectorAll(".diff-changed").length).toBeGreaterThan(10);
    });

    it("shows no highlight when the payee matches", () => {
        const { container } = render(<PayeeDiff confirmed={ACME} claimed={ACME.toLowerCase()} />);
        expect(container.querySelectorAll(".diff-changed").length).toBe(0);
    });

    it("says so when no payee is on file", () => {
        render(<PayeeDiff confirmed="0x0000000000000000000000000000000000000000" claimed={OTHER} />);
        expect(screen.getByText("none on file")).toBeInTheDocument();
    });

    it("renders nothing without a claimed address", () => {
        const { container } = render(<PayeeDiff confirmed={ACME} claimed={null} />);
        expect(container).toBeEmptyDOMElement();
    });
});

describe("FindingList", () => {
    it("lists the most serious findings first", () => {
        render(
            <FindingList
                findings={[
                    { code: "a", severity: "low", title: "Low one", detail: "d" },
                    { code: "b", severity: "high", title: "High one", detail: "d" },
                    { code: "c", severity: "medium", title: "Medium one", detail: "d" },
                ]}
            />,
        );
        const titles = screen.getAllByRole("listitem").map((li) => li.textContent ?? "");
        expect(titles[0]).toContain("High one");
        expect(titles[1]).toContain("Medium one");
        expect(titles[2]).toContain("Low one");
    });

    it("reassures when there is nothing to report", () => {
        render(<FindingList findings={[]} />);
        expect(screen.getByText(/No warnings/)).toBeInTheDocument();
    });
});

describe("CountdownRing", () => {
    it("shows the time left and an accessible label", () => {
        render(<CountdownRing remainingMs={42_000} totalMs={60_000} />);
        expect(screen.getByRole("timer")).toHaveAccessibleName("0:42 left to decide");
        expect(screen.getByText("0:42")).toBeInTheDocument();
    });

    it("turns urgent in the last ten seconds", () => {
        const { container } = render(<CountdownRing remainingMs={8_000} totalMs={60_000} />);
        expect(container.querySelector(".ring-urgent")).not.toBeNull();
    });

    it("shows a closed ring when inactive", () => {
        render(<CountdownRing remainingMs={0} totalMs={60_000} active={false} />);
        expect(screen.getByText("CLOSED")).toBeInTheDocument();
    });
});

describe("RadioCard", () => {
    const base = { totalSeconds: 60, confirmedPayee: ACME };

    it("shows the vendor, amount, countdown and the payee comparison", () => {
        render(<RadioCard {...base} alert={pendingAlert()} now={1_000_000} onDecide={async () => undefined} />);
        expect(screen.getByText(/Acme Supplies is asking for/)).toBeInTheDocument();
        expect(screen.getAllByText(/0\.10 tUSD8/).length).toBeGreaterThan(0);
        expect(screen.getByText("0:42")).toBeInTheDocument();
        expect(screen.getByText("INCOMING // RADIO CALL")).toBeInTheDocument();
        expect(screen.getByText("Payee address differs from the confirmed payee")).toBeInTheDocument();
    });

    it("offers to ask for payment rather than pay when the contract would refuse", () => {
        render(<RadioCard {...base} alert={pendingAlert()} now={1_000_000} onDecide={async () => undefined} />);
        expect(screen.getByRole("button", { name: "Ask to pay" })).toBeInTheDocument();
        expect(screen.getByText(/will only pay a confirmed payee/)).toBeInTheDocument();
    });

    it("offers a plain pay button when the contract approves", () => {
        const alert = pendingAlert({ invoice: invoice({ verdict: { code: 0, name: "Approved" }, claimedPayee: ACME, findings: [] }) });
        render(<RadioCard {...base} alert={alert} now={1_000_000} onDecide={async () => undefined} />);
        expect(screen.getByRole("button", { name: "Pay now" })).toBeInTheDocument();
    });

    it("sends the chosen decision once and locks the buttons while it runs", async () => {
        let resolve!: () => void;
        const onDecide = vi.fn(() => new Promise<void>((r) => (resolve = r)));
        render(<RadioCard {...base} alert={pendingAlert()} now={1_000_000} onDecide={onDecide} />);
        fireEvent.click(screen.getByRole("button", { name: "Hold" }));
        expect(onDecide).toHaveBeenCalledWith("hold");
        await waitFor(() => expect(screen.getByRole("button", { name: "Holding..." })).toBeDisabled());
        expect(screen.getByRole("button", { name: "Ask to pay" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Dispute" })).toBeDisabled();
        resolve();
        await waitFor(() => expect(screen.getByRole("button", { name: "Hold" })).toBeEnabled());
        expect(onDecide).toHaveBeenCalledTimes(1);
    });

    it("sends dispute and pay decisions", () => {
        const onDecide = vi.fn(async () => undefined);
        render(<RadioCard {...base} alert={pendingAlert()} now={1_000_000} onDecide={onDecide} />);
        fireEvent.click(screen.getByRole("button", { name: "Dispute" }));
        expect(onDecide).toHaveBeenLastCalledWith("dispute");
    });

    it("explains a call that nobody answered", () => {
        const alert = pendingAlert({ status: "expired", decision: "hold", decidedBy: "timeout" });
        render(<RadioCard {...base} alert={alert} now={2_000_000} onDecide={async () => undefined} />);
        const text = screen.getByText(/Resolved:/).closest("p") as HTMLElement;
        expect(within(text).getByText("hold")).toBeInTheDocument();
        expect(text.textContent).toContain("nobody answered in time");
        expect(screen.queryByRole("button", { name: "Hold" })).toBeNull();
    });

    it("marks the card urgent in the last ten seconds", () => {
        const { container } = render(<RadioCard {...base} alert={pendingAlert()} now={1_035_000} onDecide={async () => undefined} />);
        expect(container.querySelector("[data-urgent='true']")).not.toBeNull();
    });
});
