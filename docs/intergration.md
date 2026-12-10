# Integration guide

How to configure Vouch, call it from your own agent, and wire in the SDK.

> **Check against source:** variable names below follow the README layout (`contracts/.env`, `agent/.env`, `frontend/.env`). Compare with the `.env.example` files and adjust if any name differs.

## Prerequisites

- Node 22.13 or newer
- Foundry (`forge`, `anvil`, `cast`) on your PATH
- A wallet funded with testnet gas on QDay Aevum (chain 44005)
- tUSD8 for the vault

## Network

| Item | Value |
| --- | --- |
| Chain id | 44005 |
| Explorer | https://explorer-test.qday.info |
| RPC URL | Set in `.env` (use the endpoint published by QDay) |

## 1. Contracts (`contracts/.env`)

| Variable | Purpose |
| --- | --- |
| `RPC_URL` | Testnet RPC endpoint |
| `DEPLOYER_PRIVATE_KEY` | Key that deploys and becomes owner |
| `OWNER_ADDRESS` | Owner wallet |
| `AGENT_ADDRESS` | Address of the agent's session key |
| `TOKEN_ADDRESS` | tUSD8 address (`0x456569838f1d43009A91ebA4263147Afd7233483`) |
| `TIME_LOCK_SECONDS` | Delay before a payee can be confirmed |
| `PER_INVOICE_LIMIT` | Max single payment |
| `DAILY_CAP` | Max per calendar day |
| `SPEND_CAP` | Max total for the session key |
| `SESSION_EXPIRY` | Key expiry as a timestamp or duration |

Deploy and seed:

```
cp .env.example contracts/.env
./scripts/deploy-and-seed.sh
```

The script writes a deployment file to `contracts/deployments/`. The agent and Docker setup read it.

Never commit `.env` files.

## 2. Agent (`agent/.env`)

| Variable | Purpose |
| --- | --- |
| `RPC_URL` | Same RPC endpoint |
| `CHAIN_ID` | `44005` |
| `AGENT_KEY` | The session key. Not the owner key |
| `PAYEE_GUARD_ADDRESS` | PayeeGuard address |
| `DEPLOYMENT_FILE` | Path to the deployment JSON, if used instead of addresses |
| `RADIO_TIMEOUT_SECONDS` | Countdown before the safe default. Default 60 |
| `ANTHROPIC_API_KEY` | Optional. Enables model extraction and alert text |
| `MODEL` | Optional. For example `claude-sonnet-5-5` |
| `PORT` | REST and live updates. Default 8787 |
| `DATABASE_PATH` | SQLite file |

Run:

```
cd agent
npm install
npm start
```

Without `ANTHROPIC_API_KEY` the agent runs on rules alone.

### Vendors (`agent/config/vendors.json`)

Maps vendor names and sender domains to a slug. The vendor id on chain is `keccak256(slug)`.

```json
{
  "vendors": [
    {
      "slug": "acme-supplies",
      "names": ["Acme Supplies Ltd", "Acme"],
      "domains": ["acme-supplies.example"]
    }
  ]
}
```

This file is used for matching only. The chain decides what each vendor id may receive.

## 3. Dashboard (`frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_AGENT_URL` | Agent API, for example `http://localhost:8787` |
| `VITE_RPC_URL` | RPC endpoint |
| `VITE_CHAIN_ID` | `44005` |
| `VITE_PAYEE_GUARD_ADDRESS` | PayeeGuard address |

```
cd frontend
cp .env.example .env
npm run dev
```

Connect the **owner** wallet to confirm payees, release, dispute, revoke and pause.

## 4. First-run checklist

1. Fund the vault with tUSD8.
2. Fund the agent key with gas.
3. Grant the session key (scope, expiry, spend cap).
4. Propose each vendor's payee, wait out the time lock, then confirm with the owner wallet.
5. Run `./scripts/preflight.sh`. It checks vault balance, gas, key expiry and that the agent responds.

## 5. Sending invoices to the agent

Paste text or upload a file in the dashboard's "Send an invoice" panel, or post to the agent API:

```
curl -X POST http://localhost:8787/api/invoices \
  -F "file=@invoice.pdf"
```

> Endpoint paths are illustrative. See `agent/src` for the exact routes.

## 6. Using the SDK in your own agent

`@vouch/payee-guard` is a typed client for PayeeGuard.

```ts
import { PayeeGuardClient } from "@vouch/payee-guard";

const guard = new PayeeGuardClient({
  rpcUrl: process.env.RPC_URL!,
  address: process.env.PAYEE_GUARD_ADDRESS!,
  signerKey: process.env.AGENT_KEY!, // the scoped session key
});

const vendorId = guard.vendorId("acme-supplies");

// Ask the contract first. Nothing is sent.
const verdict = await guard.preflight({ vendorId, payee, amount, docHash });

if (verdict.ok) {
  await guard.pay({ vendorId, payee, amount, docHash });
} else {
  await guard.hold({ vendorId, docHash, reason: verdict.reason });
}
```

> Class and method names are illustrative. Match them to `sdk/src`.

Design rule for integrators: give your model a tool that calls `preflight`, `pay` and `hold`, and nothing with more authority. Even if the model is steered, the contract refuses payments to unconfirmed payees.

## 7. Local development

```
./scripts/setup.sh
./scripts/local-demo.sh
```

Starts a local chain with a mock token, deploys, runs the agent and serves the dashboard on http://localhost:5173. The printed development key is public. Never use it elsewhere.

## 8. Attack lab (`attack-lab/.env`)

| Variable | Purpose |
| --- | --- |
| `AGENT_KEY` | The agent's key, the same one the agent folder uses |
| `ANTHROPIC_API_KEY` | Key for the model under test |
| `VOUCH_API_URL` | Running agent, only needed for `--vouch` |
| `ANTHROPIC_BASE_URL` | Optional. Points the model client at a proxy |

Usage is in [attack-lab/README.md](../attack-lab/README.md).

## 9. Docker

```
docker compose up --build
```

Needs `agent/.env` and a deployment file in `contracts/deployments/`. Dashboard: http://localhost:8080. Agent API: http://localhost:8787.

## 10. Operations

| Task | Command |
| --- | --- |
| Check readiness | `./scripts/preflight.sh` |
| Reset local state | `./scripts/reset.sh` |
| Restore from backup | `./scripts/restore.sh` |
| Run all tests | `./scripts/test-all.sh` |

## 11. Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `PayeeMismatch` | Payee on the invoice is not the confirmed one. Working as intended |
| `PayeeNotConfirmed` | Vendor has no active payee yet. Propose and confirm |
| `TimeLockActive` | Wait for the delay, then confirm |
| Invoice stuck at `agent_blocked` | Key expired or revoked. Grant a new key, then retry |
| `needs_owner` | Owner chose pay but payee is unconfirmed. Confirm the payee |
| Transaction fails with no reason | Agent key out of gas, or vault underfunded |