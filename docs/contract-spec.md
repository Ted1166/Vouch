# Contract specification

> **Check against source:** this spec describes behaviour and intended interfaces. Function and error names below match the README and architecture docs. Verify exact signatures against `contracts/src/` and update this file if they differ.

Solidity, built with Foundry. MIT licensed. Deployed addresses are in the [README](../README.md).

## Overview

| Contract | Role |
| --- | --- |
| `PayeeGuard` | Holds funds, keeps the confirmed payee list, enforces limits, executes payments and holds |
| `SessionKeyModule` | Issues scoped, expiring, revocable keys to the agent |
| `ReceiptRegistry` | Append-only record of decisions, writable only by PayeeGuard |
| `PayeeIdentityAdapter` | Optional check that a payee owns an ERC-8004 identity token |

## Roles

| Role | Who | Can |
| --- | --- | --- |
| Owner | Human wallet | Propose, confirm, cancel and remove payees. Set limits. Grant and revoke session keys. Release, dispute, pause. Fund the vault |
| Agent | Session key | Call `pay` and `hold` within its scope. Nothing else |
| Anyone | Any address | Read state. Call `expireHold` once a window has closed (if exposed that way) |

## Identifiers

- **Vendor id**: `keccak256(slug)` of the vendor's slug, for example `keccak256("acme-supplies")`.
- **Document hash**: `keccak256` of the invoice file bytes. Used as the invoice id and as the duplicate key.

## PayeeGuard

### Payee lifecycle

```
proposePayee(vendorId, payee)   owner only. Starts or restarts the time lock
confirmPayee(vendorId)          owner only. Only after the time lock has passed
cancelPayee(vendorId)           owner only. Drops the pending payee, keeps the active one
removePayee(vendorId)           owner only. Clears the active payee
```

Rules:

- A proposal is **pending**. The previous active payee keeps working until `confirmPayee`.
- Proposing again for the same vendor restarts the time lock.
- `confirmPayee` reverts if the time lock has not elapsed.
- If the identity adapter is enabled, `proposePayee` and `confirmPayee` also require the payee to hold an identity token.

### Payments

```
preflight(vendorId, payee, amount, docHash)   view. Returns a verdict without sending funds
pay(vendorId, payee, amount, docHash)         agent or owner. Sends tUSD8 to the confirmed payee
hold(vendorId, docHash, reason)               agent or owner. Marks the invoice held
release(docHash)                              owner only. Releases a held invoice for payment
dispute(docHash)                              owner only. Closes a held invoice as disputed
expireHold(docHash)                           Closes a held invoice after its decision window
```

`pay` succeeds only if all of these hold:

1. Contract is not paused.
2. Caller is the owner, or a session key that is active, unexpired, and has the pay permission.
3. `payee` equals the confirmed payee for `vendorId`.
4. `amount` is within the per-invoice limit.
5. Daily cap and total spend cap would not be exceeded.
6. `docHash` has not been used before.
7. The vault has enough balance.

On success it transfers through the safe-transfer wrapper and writes a `Paid` receipt.

`hold` records the reason, writes a `Held` receipt, and does not move funds.

### Limits and settings (owner only)

| Setting | Meaning |
| --- | --- |
| Per-invoice limit | Maximum single payment |
| Daily cap | Maximum paid in one calendar day (UTC buckets) |
| Spend cap | Maximum total the session key may spend over its life |
| Time lock | Delay between a payee proposal and when it can be confirmed |
| Hold window | How long a held invoice waits for a decision before `expireHold` |
| Pause | Stops `pay` and payee confirmation. Holds and owner exits still work |

### Errors

| Error | Raised when |
| --- | --- |
| `PayeeMismatch` | Payee is not the confirmed payee for the vendor |
| `PayeeNotConfirmed` | Vendor has no active payee |
| `TimeLockActive` | `confirmPayee` called before the delay passed |
| `OverInvoiceLimit` | Amount exceeds the per-invoice limit |
| `OverDailyCap` | Payment would exceed the daily cap |
| `OverSpendCap` | Payment would exceed the session key's spend cap |
| `DuplicateInvoice` | Document hash already used |
| `NotAuthorized` | Caller lacks permission |
| `SessionExpired` / `SessionRevoked` | Key is no longer valid |
| `Paused` | Contract is paused |
| `IdentityRequired` | Identity check is on and payee has no token |

### Events

`PayeeProposed`, `PayeeConfirmed`, `PayeeCancelled`, `PayeeRemoved`, `Paid`, `Held`, `Released`, `Disputed`, `HoldExpired`, `Paused`, `Unpaused`.

## SessionKeyModule

```
grant(agent, permissions, expiry, spendCap)   owner only
revoke(agent)                                 owner only. Takes effect at once
isValid(agent, permission)                    view
```

Scope of the agent's key:

| Permission | Allowed |
| --- | --- |
| Pay confirmed payees | Yes, within limits |
| Hold invoices | Yes |
| Change payees, limits, or keys | No |
| Withdraw | No |

A key stops working at its expiry or when revoked. Spend counters track total and per-day amounts.

## ReceiptRegistry

Append-only. Only PayeeGuard may write.

| Field | Meaning |
| --- | --- |
| `docHash` | Hash of the invoice document |
| `vendorId` | Vendor id |
| `payee` | Address paid or checked |
| `amount` | Amount in token units |
| `kind` | `Paid`, `Held`, `Released`, `Disputed`, `Expired` |
| `reason` | Short reason code or text for holds |
| `timestamp` | Block time |
| `actor` | Who triggered it (agent key or owner) |

## PayeeIdentityAdapter

Wraps an ERC-8004 identity registry. When enabled, a payee must own an identity token to be proposed or confirmed. On the live testnet deployment it is **off** because no registry was available. It is tested against a mock registry.

## Token handling

tUSD8 returns data in its own way, so transfers go through a safe-transfer wrapper that tolerates missing or unusual return values and reverts on failure.

## Invariants (tested)

1. Funds only leave to a confirmed payee or by an explicit owner action.
2. Total paid by a session key never exceeds its spend cap.
3. Paid in one day never exceeds the daily cap.
4. A document hash is paid at most once.
5. A revoked or expired key can never pay.
6. Only PayeeGuard writes receipts.

Fuzz tests cover invariants 2 to 4. `contracts/test/Injection.t.sol` and the compromised-agent suite cover 1, 5 and the permission boundary.

## Known limits

Calendar-day buckets can allow a burst around midnight (up to two days of cap in a short span). The agent key is a plain account, not a smart account. The owner is a single key. See [roadmap.md](roadmap.md).