import { PERMISSION_HOLD, PERMISSION_PAY, PayeeGuardClient } from "@vouch/payee-guard";
import type { Address } from "viem";

export interface SessionStatus {
    address: Address;
    active: boolean;
    revoked: boolean;
    expiresAt: number;
    canPay: boolean;
    canHold: boolean;
    spendCap: string;
    spent: string;
}

export async function readSession(client: PayeeGuardClient, agent: Address): Promise<SessionStatus> {
    const session = await client.getSession(agent);
    const active = await client.isSessionActive(agent);
    return {
        address: agent,
        active,
        revoked: session.revoked,
        expiresAt: Number(session.expiresAt),
        canPay: (session.permissions & PERMISSION_PAY) !== 0,
        canHold: (session.permissions & PERMISSION_HOLD) !== 0,
        spendCap: session.spendCap.toString(),
        spent: session.spent.toString(),
    };
}

export async function assertAgentIsNotOwner(client: PayeeGuardClient, agent: Address): Promise<void> {
    const owner = await client.getOwner();
    if (owner.toLowerCase() === agent.toLowerCase()) {
        throw new Error("the agent key is the owner key; use a separate scoped session key");
    }
}
