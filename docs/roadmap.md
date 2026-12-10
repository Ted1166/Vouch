# Roadmap and known limits

This is the honest list of what Vouch does not do yet, and what comes next.

## Known limits today

| Limit | Why it matters | Planned fix |
| --- | --- | --- |
| The agent key is a plain account with on-chain scope, not a smart account | Scope is enforced by PayeeGuard, but the key is not a full account abstraction wallet | Move to a smart account with native session keys |
| The identity check is off on the live deployment | No ERC-8004 registry was available on the testnet | Turn on `PayeeIdentityAdapter` once a registry is deployed. Already tested against a mock |
| The owner is a single key | Loss or compromise of that key is the biggest remaining risk | Multisig or threshold owner, plus a recovery path |
| Daily cap uses calendar-day buckets | A burst across midnight can use two days of cap close together | Rolling-window cap |
| No external audit | Contracts are tested but not independently reviewed | Third-party audit before any real funds |
| Payee list is per vendor, one active payee | Real suppliers may use several accounts | Multiple confirmed payees per vendor |
| Single token (tUSD8) | Real payables use several currencies | Multi-token support with per-token limits |
| Invoice data lives off chain | Only the document hash is on chain | Optional encrypted storage with hash anchoring |
| Public chain | Amounts and payees are visible | Privacy options for sensitive payees |

## Near term

- Turn on the identity check where a registry exists
- Rolling-window daily cap
- Owner notifications by email, chat and mobile push for radio calls
- Better PDF and image extraction, with a confidence score
- Per-vendor limits and per-vendor time locks
- Calendar-aware rules, such as expected payment dates

## Medium term

- Smart-account agent with native session keys
- Multisig owner with role separation (approver, operator, auditor)
- Multiple payees per vendor and rotation policies
- Accounting exports (CSV and common accounting formats) built from receipts
- Purchase-order matching: refuse invoices with no matching order

## Longer term

- Confirmation of Payee as shared infrastructure: a public registry of confirmed payees that agents from different organisations can query
- Fiat rails and stablecoin off-ramps for suppliers
- Reputation signals for payees, drawn from ERC-8004 identity data
- Formal verification of the core invariants

## Real-world utility

The pattern fits any case where an automated system pays people it learned about from untrusted text: supplier invoices, expense claims, payroll changes, grant payouts, and refunds. In each case the model can help read and explain, while the contract decides who can be paid.

## What we will not do

- Put a model in the decision path for who gets paid
- Let the agent change payees, raise limits, or withdraw
- Claim a model is safe because it behaved well in tests

## Contributing

The contracts and SDK are MIT licensed. Issues and pull requests are welcome, especially on the items above.