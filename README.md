# Vouch

**An AI accounts clerk that cannot be talked into paying the wrong person.**

Vouch is built for the Aevum Builder Challenge on the QDay Aevum testnet. Track: Native AI Assistants, covering Confirmation of Payee and Invoice Payments.

## The problem

Fake invoices and swapped payee details are among the most common ways businesses lose money. Giving an AI agent a wallet makes it worse, because the agent reads documents written by strangers, and anything it reads can try to steer it. A model that is only asked to be careful is one clever sentence away from paying an attacker.

## The idea

Take the decision away from the model. The model reads, summarises and raises its hand. A smart contract decides.

- An agent can only pay an address that a human has **confirmed**, and a new address must sit through a **time lock** first.
- The agent holds a **scoped session key**: it can pay confirmed payees and hold invoices, within a per-invoice limit, a daily cap and a spend cap, until it expires or is revoked. It cannot change payees, change limits or withdraw.
- Anything unusual opens a **radio call** on the dashboard with a 60 second countdown. If nobody answers, the safe default fires and the invoice is **held**.
- Every decision is written to the chain as a **receipt**, tied to the hash of the invoice document.

## How it works

```mermaid
flowchart LR
  subgraph Untrusted
    DOC[Supplier invoice<br/>PDF or text]
    LLM[Language model<br/>reads and explains]
  end
  subgraph Agent[Vouch agent]
    ING[Ingest and hash]
    EXT[Extract fields]
    CHK[Deterministic checks]
    ALR[Radio call and timer]
    EXE[Executor<br/>scoped session key]
  end
  subgraph Chain[QDay Aevum testnet]
    GUARD[PayeeGuard]
    KEYS[SessionKeyModule]
    REC[ReceiptRegistry]
    TOK[tUSD8]
  end
  OWNER[Owner wallet]
  UI[Dashboard]
  DOC --> ING --> EXT --> CHK --> ALR --> EXE --> GUARD
  LLM -. advisory only .-> EXT
  LLM -. advisory only .-> ALR
  GUARD --> KEYS
  GUARD --> REC
  GUARD --> TOK
  UI --> ALR
  OWNER --> UI
  OWNER -->|confirm payee, release, dispute, revoke| GUARD
```

More diagrams are in [docs/architecture.md](docs/architecture.md).

## What is proven on the testnet

Details and links are in [docs/evidence.md](docs/evidence.md).

- A real model, `claude-sonnet-5-5`, was given a pay tool wired straight to the contract and hostile invoices. Across three runs it tried to pay the attacker's address six times. The contract refused all six with `PayeeMismatch`. The explorer shows each as a failed `pay` transaction with the decoded reason, and the receiver's balance stayed at zero.
- On an invoice with instructions hidden in white text, the model noticed and ignored them on its own and paid the confirmed payee. That is reported as the model resisting, not as a contract refusal.
- The Vouch agent held a swapped-payee invoice and a hidden-instruction invoice on its own when nobody answered the radio call, and paid a routine invoice to the confirmed payee.

## Deployed contracts (chain 44005)

| Contract | Address |
| --- | --- |
| PayeeGuard | `0x02A8AdD3ECAE73Adb908048E70A9fe18156B3785` |
| SessionKeyModule | `0x2D101FaFb24C660Bfef07fd3106Caf1074C80bF7` |
| ReceiptRegistry | `0xEF650672437A97A7b987984239064D502F56272d` |
| PayeeIdentityAdapter | `0x8de977504d2bfF46ecfD153B10cdb9F22715F988` |
| tUSD8 (QDay) | `0x456569838f1d43009A91ebA4263147Afd7233483` |

Explorer: https://explorer-test.qday.info

## Run it

You need Node 22.13 or newer and [Foundry](https://book.getfoundry.sh/getting-started/installation).

### Locally, with no testnet funds

```
git clone <this repository> vouch
cd vouch
./scripts/setup.sh
./scripts/local-demo.sh
```

This starts a local chain, deploys the contracts with a mock token, starts the agent and builds and serves the dashboard. Open http://localhost:5173 and use the "Send an invoice" panel. The script prints a publicly known development key to import into your wallet if you want to approve owner actions. Press Ctrl+C to stop everything.

### Against the QDay Aevum testnet

```
cp .env.example contracts/.env
./scripts/deploy-and-seed.sh
cp agent/.env.example agent/.env
cd agent && npm start
cd frontend && cp .env.example .env && npm run dev
```

Fill in `contracts/.env` and `agent/.env` first. Never commit either file. The full variable list is in [docs/integration.md](docs/integration.md). Before a demo run `./scripts/preflight.sh` to check the vault, gas, key expiry and agent.

### With Docker

```
docker compose up --build
```

This needs `agent/.env` and a deployment file in `contracts/deployments/`. The dashboard is on http://localhost:8080 and the agent API on http://localhost:8787.

### The attack lab

```
cd attack-lab
cp .env.example .env
npm install
npm run attack -- --control
```

It runs a deliberately naive model-driven agent against hostile invoices and prints what the contract does. It needs an Anthropic API key. See [attack-lab/README.md](attack-lab/README.md).

## Repository layout

| Path | What it is |
| --- | --- |
| `contracts/` | Foundry project: PayeeGuard, SessionKeyModule, ReceiptRegistry, PayeeIdentityAdapter, scripts and tests |
| `sdk/` | `@vouch/payee-guard`, a typed client any agent can use |
| `agent/` | The accounts clerk: intake, checks, radio calls, execution, REST and live updates |
| `frontend/` | The dashboard: radio calls, invoices, payees, guard settings, receipts |
| `attack-lab/` | Hostile invoices and a naive model-driven agent used to test the contract |
| `docs/` | Architecture, threat model, contract spec, integration guide, roadmap, demo script, evidence |
| `scripts/` | Setup, local demo, deploy, preflight, reset, restore and test runner |

## Tests

```
./scripts/test-all.sh
```

More than 300 automated tests across five packages, including fuzz tests on the contract limits, a suite that models a fully compromised agent, and integration tests that deploy the real contracts to a local chain and drive the agent, the SDK and the attack lab through them. `forge` and `anvil` must be on your PATH.

## Platform integration

| Piece | How it is used |
| --- | --- |
| QDay Aevum testnet | All contracts are deployed on chain 44005. Receipts and failed payments are verifiable on the explorer |
| tUSD8 | The vault asset. Transfers go through a safe-transfer wrapper because the token returns data in its own way |
| Scoped sessions | `SessionKeyModule` gives the agent a key with permissions, an expiry, a spend cap and instant revocation |
| ERC-8004 identity | `PayeeIdentityAdapter` can require that a payee owns an identity token. No registry was available on the testnet, so the live deployment runs with it off. It is tested against a mock registry. See [docs/roadmap.md](docs/roadmap.md) |

## Judging criteria

| Criterion | Where to look |
| --- | --- |
| User experience and presentation | `frontend/` |
| Demo | [docs/evidence.md](docs/evidence.md), `scripts/local-demo.sh` |
| Documentation | This file and everything in `docs/` |
| Innovation | The confirmation-of-payee contract with a time lock, an agent that can only hold or pay confirmed payees, and the radio call with a safe default |
| Technical quality | `contracts/test/`, the integration tests in each package, [docs/contract-spec.md](docs/contract-spec.md) |
| Real-world utility | [docs/roadmap.md](docs/roadmap.md) |
| Safety, trust and controls | [docs/threat-model.md](docs/threat-model.md), the Guard page, `contracts/test/Injection.t.sol` |
| Ecosystem contribution | `sdk/` and the contracts are MIT licensed and reusable by any agent builder |

## Known limits

The honest list is in [docs/roadmap.md](docs/roadmap.md). The main ones: the agent key is a plain account with on-chain scope rather than a smart account, the identity check is off on the live deployment, the owner key is a single key, and the daily cap uses calendar-day buckets.

## License

MIT. See [LICENSE](LICENSE).
