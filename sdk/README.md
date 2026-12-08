# @vouch/payee-guard

TypeScript SDK for the PayeeGuard contracts. It gives any agent or app three things: a way to pay only confirmed payees, a way to hold anything suspicious for a human decision, and a verifiable receipt trail tied to the invoice document.

## Install

```
npm install @vouch/payee-guard viem
```

## Quick start

```ts
import { createPublicClient, createWalletClient, http, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  PayeeGuardClient,
  createChain,
  hashInvoiceDocument,
  parseDeployment,
  vendorIdFor,
} from "@vouch/payee-guard";

const deployment = parseDeployment(deploymentJson);
const chain = createChain({ id: deployment.chainId, name: "aevum", rpcUrl });

const client = new PayeeGuardClient({
  publicClient: createPublicClient({ chain, transport: http(rpcUrl) }),
  walletClient: createWalletClient({ account: privateKeyToAccount(agentKey), chain, transport: http(rpcUrl) }),
  deployment,
});

const outcome = await client.submit({
  vendorId: vendorIdFor("acme-supplies"),
  payee: "0x...",
  amount: parseUnits("250", 18),
  invoiceHash: hashInvoiceDocument(invoiceBytes),
});
```

`submit` runs the contract preflight and then pays, holds or skips:

| Preflight verdict | Action | Hold reason |
| --- | --- | --- |
| Approved | pay | none |
| PayeeMismatch | hold | PayeeChanged |
| NoActivePayee | hold | PayeeUnknown |
| OverInvoiceLimit | hold | OverLimit |
| DailyCapExceeded | hold | DailyCap |
| Paused, InsufficientBalance | hold | Flagged |
| DuplicateInvoice, ZeroAmount | skip | none |

Pass `flagged: true` to force a hold on an invoice the contract would approve. This is how an advisory model raises a concern: it can only make a payment stricter, never looser. The contract is the only thing that can approve a payment.

## Owner operations

```ts
await owner.proposePayee(vendorId, newPayee);
await owner.confirmPayee(vendorId);
await owner.releaseHold(invoiceHash);
await owner.disputeHold(invoiceHash);
await owner.pause();
await owner.revokeSession(agentAddress);
```

## Receipts

```ts
const verification = await client.verifyInvoiceDocument(hashInvoiceDocument(bytes));
verification.trail.map((r) => r.decision);
```

## Errors

Reverts are decoded into `VouchError` with the contract error name and arguments.

```ts
try {
  await client.pay(invoice);
} catch (error) {
  if (error instanceof VouchError && error.errorName === "PayeeMismatch") {
    const [expected, provided] = error.args;
  }
}
```

To put a rejected transaction on the explorer, send it without simulation:

```ts
const tx = await client.pay(invoice, { skipSimulation: true, gas: 400_000n });
tx.status;
```

## Development

```
npm install
npm run abi
npm run typecheck
npm test
```

`npm run abi` regenerates the ABI files from `../contracts/out`, so run `forge build` first. The integration test deploys the contracts to a local anvil node and needs `forge` and `anvil` on the PATH. It is skipped when they are missing.
