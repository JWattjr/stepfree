# StepFree

StepFree is a historical review application for evaluating step-free station journeys against dated operator notices. It is not live navigation and does not describe current station conditions.

## Current replay

- Case: London Liverpool Street lift refurbishment notice
- Replay instant: 2026-11-25 12:00 UTC (within the frozen 2026-11-25 to 2026-11-26 UTC window)
- Network: GenLayer StudioNet (chain ID 61999)
- Current contract: `0x9135fA6F7658533764BbA9fF2300c22599D86eA0`
- GenLayer Explorer Contract: https://explorer-studio.genlayer.com/address/0x9135fA6F7658533764BbA9fF2300c22599D86eA0
- Final ruling: revision 2 supersedes contributor proposal revision 1. An independently signed challenge corrected the claim about the P10 service lift. The ruling identified the main passenger lift as the only affected candidate.
- Final adjudication receipt: https://explorer-studio.genlayer.com/tx/0xb9b46fc32880693cce7f1a7ce0ff342d6487f6bfd5cb9661b769776d5cab0f39
- [Open the live replay](https://stepfree-liverpool-replay-2026.vercel.app/) without a wallet. Select **Baseline → Proposal → Ruling** to see why the route changes.
- [Reviewer walkthrough](evidence/reviewer-walkthrough.md) · [Proof manifest](evidence/proof-manifest.json) · [Portal submission draft](evidence/portal-draft.md)

The app fails closed: it must not mark a journey as available unless every connection in the route has affirmative support. Missing or insufficient evidence produces `UNKNOWN`, and unresolved adjudication remains pending.

## Evidence

- Official Network Rail notice: https://www.networkrailmediacentre.co.uk/news/london-liverpool-street-lift-refurbishment-to-improve-reliability
- Official station map: https://www.networkrail.co.uk/wp-content/uploads/2024/08/London-Liverpool-Street-Station-Map.pdf
- Frozen graph and evidence digests: see `evidence/manifest.json` and `evidence/provenance.md`.
- Deployment and write receipts: see `evidence/deployment-attempts.json`.
- Final deployment and writes: see `evidence/studionet-replay.jsonl`. The verified case state and ordered routes are in `evidence/studionet-final-state.json`.

## Run locally

Use Node.js 24 and Python 3.14. The checked-in npm lockfile pins the frontend and CLI dependencies.

```powershell
npm ci
npm run dev
```

To read the deployed contract, set `VITE_CONTRACT_ADDRESS` to the current address in `.env.local`. Writes require a wallet connected to StudioNet.

## Validate

```powershell
python -m pip install -r requirements-dev.txt
genvm-lint check contracts/stepfree.py
genvm-lint schema contracts/stepfree.py
python -m pytest tests/direct -q
npm run build
node scripts/verify-studionet.mjs 0x9135fA6F7658533764BbA9fF2300c22599D86eA0 --require-final
```

The direct suite covers one-way and stair edges, disconnected and unknown routes, stale versions, duplicate proposals and challenges, abandonment, ambiguous evidence, and replay-window bounds.

The SDK verification command checks the current deployment without a signing wallet. Pass `--require-final` after the address to require proof of a corrected ruling, the platform reroute through Broadgate, and the comparison route through the platform 10 service lift.

The deployed contract reads specific sections of the official notice before classifying the four candidate connections. Each validator fetches the notice independently. The contract applies the result when consensus accepts the classifications and passage IDs. The eastbound platform journey now uses Broadgate exit and the lifts beside Kiehl’s. The comparison journey from the concourse to the exit still uses the platform 10 service lift.

For a fresh authorized StudioNet replay, run `node scripts/run-studionet-replay.mjs --submit` from a separate checkout without the existing journal. It progresses through deployment, proposal, challenge, and adjudication using two faucet-funded accounts held in memory. The journal records each hash before receipt polling.
