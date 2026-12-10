# Architecture

Vouch has one rule: the model may read and explain, but only the contract may decide. Everything else follows from that.

## Components

| Component | Responsibility | Trust |
| --- | --- | --- |
| Contracts | Hold the funds, hold the confirmed payee list, enforce limits, write receipts | The only authority over money |
| Agent | Read invoices, run checks, raise radio calls, send transactions with a scoped key | Can pay confirmed payees and hold. Nothing else |
| Language model | Optional. Extracts fields and writes alert text | Untrusted. Never in the decision path |
| Dashboard | Show calls and state, let the owner decide and sign | Reads from the agent and the chain. Owner actions are signed by the owner's wallet |
| Owner wallet | Confirm payees, release, dispute, revoke, pause | The root of trust |

## System view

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
    DB[(SQLite audit log)]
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
  CHK --> DB
  GUARD --> KEYS
  GUARD --> REC
  GUARD --> TOK
  UI --> ALR
  OWNER --> UI
  OWNER -->|confirm payee, release, dispute, revoke| GUARD
```

## Trust boundary

Text from a document, and anything a model says about it, is data. It is reduced to typed fields, and every decision is then re-derived from the chain and from history.

```mermaid
flowchart TB
  A[Untrusted: document text and model output] --> B[Typed fields only]
  B --> C[Deterministic checks against the chain and payment history]
  C --> D[Agent session key: pay confirmed payees, hold, nothing else]
  D --> E[PayeeGuard: the only authority over funds]
```

## One invoice, end to end

```mermaid
sequenceDiagram
  participant S as Supplier
  participant A as Agent
  participant C as PayeeGuard
  participant O as Owner
  S->>A: Invoice (PDF or text)
  A->>A: Hash the document, extract fields, run checks
  A->>C: preflight(vendor, payee, amount, hash)
  C-->>A: verdict
  alt Contract approves and there are no warnings
    A->>C: pay(vendor, payee, amount, hash)
    C-->>A: Transfer and a Paid receipt
  else Anything unusual
    A->>O: Radio call with a countdown
    alt The owner answers in time
      O->>A: pay, hold or dispute
      A->>C: pay or hold
    else Nobody answers
      A->>C: hold(reason)
    end
    C-->>A: A Held receipt
  end
```

If the owner chooses pay but the contract would refuse, for example because the payee is not confirmed, the agent holds the invoice instead and marks it as needing the owner. The owner then confirms the payee with their wallet.

## Confirming a payee

A new or changed payee is a proposal. The old payee stays active until the owner confirms, and confirming is only possible after the time lock.

```mermaid
stateDiagram-v2
  [*] --> NoPayee
  NoPayee --> Pending: proposePayee
  Pending --> Pending: proposePayee again restarts the time lock
  Pending --> Active: confirmPayee after the time lock
  Pending --> NoPayee: cancelPayee
  Active --> ActiveWithPending: proposePayee for a new address
  ActiveWithPending --> Active: confirmPayee swaps in the new address
  ActiveWithPending --> Active: cancelPayee keeps the old address
  Active --> NoPayee: removePayee
```

## Invoice lifecycle in the agent

```mermaid
stateDiagram-v2
  [*] --> received
  received --> analyzing
  analyzing --> needs_review: unreadable
  analyzing --> skipped: duplicate
  analyzing --> submitting: contract approves and no warnings
  analyzing --> awaiting_decision: unusual
  awaiting_decision --> submitting: owner decides or the timer expires
  submitting --> paid: pay
  submitting --> held: hold
  submitting --> needs_owner: pay asked but payee not confirmed
  submitting --> dispute_requested: dispute asked
  submitting --> agent_blocked: key revoked or expired
  held --> released: owner releases
  held --> disputed: owner disputes
  held --> expired: window closes
  needs_owner --> released
  needs_owner --> expired
  dispute_requested --> disputed
  agent_blocked --> received: retry
```

## Where state lives

| State | Where | Authority |
| --- | --- | --- |
| Funds, confirmed payees, limits, session keys | Contracts | Yes |
| Receipts | ReceiptRegistry, written only by PayeeGuard | Yes |
| Invoice history, alerts, activity log | Agent SQLite database | No. It is a cache and an audit aid. A reconcile loop reads the chain and corrects it |
| Vendor names and sender domains | `agent/config/vendors.json` | Used for matching only. A vendor id is `keccak256(slug)` and the chain decides what that id may receive |

## Failure handling

| Situation | Behaviour |
| --- | --- |
| The same file arrives twice | Matched by document hash. The earlier result is returned and nothing is sent |
| The same invoice hash reaches the contract twice | Rejected as a duplicate on chain |
| The agent crashes while sending | On restart it checks the chain. If the payment landed it only updates its record. If not, it finishes the planned action |
| A network call fails | Retried with backoff. Contract reverts are never retried |
| Two actions at once | Transactions go through a single queue, so nonces cannot collide |
| Nobody answers a radio call | The deadline is stored in the database, so it survives a restart. The default is hold |
| A hold's decision window passes | The agent calls `expireHold` so the invoice is closed on chain |
| The key is revoked or expires | Invoices become `agent_blocked` and can be retried after a new grant |
| The model fails or returns bad output | One retry, then the invoice goes to `needs_review`. The model is optional, and without it the agent runs on rules alone |
