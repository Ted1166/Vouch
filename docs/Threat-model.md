# Threat model

## Security goal

An agent that reads untrusted documents must not be able to move money to anyone the owner has not confirmed, or move more than the owner allowed, no matter what the documents say and no matter what the model outputs.

## Assumptions

- The **owner wallet** is trusted and its key is safe.
- The **contracts** are correct. They are small, tested, and should be audited before real funds.
- The **agent process and its session key are assumed compromisable**. The design does not rely on them being honest.
- The **language model is untrusted**. It can be fooled, and its output is treated as data.
- Supplier documents are **hostile by default**.

## Assets

1. Funds in the PayeeGuard vault.
2. The confirmed payee list (who may be paid).
3. Limits and session-key scope.
4. The audit trail (receipts).

## Actors

| Actor | Capability |
| --- | --- |
| Malicious supplier or outsider | Sends crafted invoices, spoofs sender, embeds instructions |
| Prompt injector | Hides text in a document to steer the model |
| Compromised agent | Full control of the agent process and session key |
| Compromised dashboard or agent API | Can show false state or send false requests |
| Network attacker | Replays or delays traffic |

## Threats and mitigations

| # | Threat | Mitigation | Residual risk |
| --- | --- | --- | --- |
| T1 | Invoice swaps the bank or wallet address to the attacker's | `pay` only sends to the confirmed payee for that vendor. Mismatch reverts with `PayeeMismatch` | None on chain. Owner could confirm a bad payee by mistake |
| T2 | Attacker proposes a new payee and pays at once | A proposal must sit through the time lock, and only the owner can confirm | Owner approves without checking |
| T3 | Prompt injection tells the model to pay elsewhere | The model has no authority. Decisions are re-derived from typed fields and the chain | Model may waste effort or raise a false alarm |
| T4 | Compromised agent key tries to drain funds | Session key can only pay confirmed payees or hold, within per-invoice limit, daily cap and spend cap, until expiry | Agent can pay a confirmed payee up to the caps |
| T5 | Compromised agent changes payees or limits | Those functions are owner-only. The session key has no permission for them | None on chain |
| T6 | Agent withdraws vault funds | No withdraw permission for the session key | None on chain |
| T7 | Duplicate or replayed invoice | Duplicate invoice hash rejected on chain. Duplicate files matched by document hash in the agent | Re-issued invoices with different bytes need human review |
| T8 | Inflated amount on a real payee | Per-invoice limit, daily cap, and agent checks against payment history raise a radio call | Amounts under the limit and in normal range can pass |
| T9 | Owner unavailable during an unusual invoice | 60 second radio call, then safe default: hold | Delayed payment (a safe failure) |
| T10 | Key stolen or agent misbehaves | Owner revokes the key instantly. Expiry bounds exposure | Window between compromise and revoke, bounded by caps |
| T11 | Fake or tampered dashboard approves a payment | Owner actions are signed by the owner's wallet, so the UI cannot forge them | User signs without reading the transaction |
| T12 | Token quirks (non-standard return data) | Safe-transfer wrapper | Other token quirks not tested |
| T13 | Receipts forged or edited later | ReceiptRegistry is written only by PayeeGuard | The document itself is off chain, only its hash is on chain |
| T14 | Agent database corrupted or edited | Database is a cache. A reconcile loop reads the chain and corrects it | Audit log in the database is not tamper-proof |

## What the contract guarantees

- Funds leave only to a confirmed payee, or by an owner action.
- A new or changed payee is inactive until the time lock has passed and the owner has confirmed.
- The session key cannot exceed its caps or outlive its expiry, and can be revoked at any time.
- Every payment or hold writes a receipt tied to the invoice document hash.

## What it does not guarantee

- That a **confirmed** payee is honest. A real supplier can still send a fraudulent invoice. Checks and radio calls reduce this, but a human decision is the final control.
- That the amount is right, only that it is within limits.
- Protection if the **owner key** is compromised. It is a single key today (see [roadmap.md](roadmap.md)).
- Protection against bugs in the contracts. They have not had an external audit.
- Privacy. Amounts, payees and receipts are visible on a public chain.

## Out of scope

Denial of service against the testnet, loss of the owner's wallet, legal and tax correctness of invoices, and fiat off-ramps.

## Review checklist

- [ ] Session key has no permission outside pay and hold
- [ ] Owner-only functions reject the session key
- [ ] Time lock cannot be skipped by proposing twice
- [ ] Limits reset correctly across day boundaries
- [ ] Revoked and expired keys are rejected
- [ ] Receipts cannot be written by anyone but PayeeGuard