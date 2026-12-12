# How AfterBell differs

Every project below is real and good at what it does. This note says plainly where AfterBell overlaps and where it doesn't. Descriptions come from each project's own DoraHacks page (read 29 Nov and 7 Dec 2026).

| Project | What it answers | Overlap with AfterBell | What AfterBell adds |
|---|---|---|---|
| **Investor Intel** (Round 1, 1st) | Issuer, filings, liquidity and a receipt behind every RWA number, including a view of prices while the exchange is closed | Receipts; issuer context; closed-market prices | A verdict for *this token, this side, this size, right now*; closed-market prices graded systematically against the next open; receipts anyone can recompute from the exact response (`/api/evidence`) |
| **Pegwatch** (Round 1, Top 30) | The real price of a dollar, a tokenized stock or gold; a Monday scoreboard of weekend wrapper prices against Monday's open | Weekend prices scored against the reopen | Every closure (weekends, holidays and overnights) across 12 tokens and an issuer ranking, turned into a pre-trade decision at your order size, plus exit depth and the issuer's door |
| **Parity Radar** (Round 1, 3rd) | Which wrapper of the same asset trades cheap, rich or broken | Sibling comparison (our `Switch wrapper`) | Compared with the listed share and the session clock, not only wrapper against wrapper; exit depth at your size |
| **Kyrionym** (Round 2) | Whether a token you hold is really what its name says (unit, unreliable price), from a wallet | Unit detection (our `Not what the name says`) | Pre-trade rather than holdings; reopen-graded history; the issuer's door and legal form |
| **Passage Watch** (Round 2) | An exit-readiness desk for tokenized stocks | Exit depth | Exit is one input to a single verdict alongside the session, the share, unit checks and the door; graded history |
| **RWA Parity** (Round 2) | Parity spreads, unit clustering, SHA-256 receipts | Receipts; unit outliers | Receipts you can recompute from the exact response PULSE served; session-aware verdicts |
| **RWA Watch: Oracle Gap Alerts** (Round 2) | When a DeFi oracle lags tokenized stocks off-hours | Off-hours gap | Aimed at the person trading, at their order size, with the door and the reopen grade |
| **NetMint** (Round 2) | Net creation and redemption per wrapper | Issuer flows | Whether the door exists and who may use it; NetMint measures whether it was used |

**What only AfterBell combines:** the session clock, the issuer door, grading at the reopen and a verdict at your order size, with every input on a receipt you can recompute, and the same answer available to AI agents over an API and MCP.
