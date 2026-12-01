# Portal submission draft (not submitted)

**Submission status:** The required GitHub Repository evidence is public and the pinned source file matches the deployed contract digest.

- **Project:** StepFree
- **Category:** Builder → Projects
- **Primary tag:** Dispute Resolution
- **Tag 1:** Evidence Assessment
- **One-liner:** Replay a dated station accessibility notice and see how a GenLayer ruling changes the modeled step-free route.
- **Description:** StepFree replays Network Rail’s Liverpool Street lift notice at 12:00 UTC on 25 November 2026. A contributor can challenge a broad outage interpretation against the official wording. StudioNet validators review four frozen connections and deterministic routing applies the accepted outcome to an affected journey and a separate comparison journey.
- **Network:** StudioNet, chain ID 61999
- **Contract:** `0x9135fA6F7658533764BbA9fF2300c22599D86eA0`
- **Contract evidence type:** GenLayer Explorer Contract
- **Contract Explorer URL:** https://explorer-studio.genlayer.com/address/0x9135fA6F7658533764BbA9fF2300c22599D86eA0
- **GenLayer Explorer Contract (earlier deployment):** https://explorer-studio.genlayer.com/address/0x01A329c872da926E99aBC607480827Da47bC3e1c
- **GenLayer Explorer Contract (earlier deployment):** https://explorer-studio.genlayer.com/address/0x81A57D481b2d3F8191899a7F018AfA860a6CA234
- **GenLayer Explorer Contract (initial deployment):** https://explorer-studio.genlayer.com/address/0x55d498b40132a0Da05FA4e5d443C1D7A2bCf5873
- **Source evidence:** Network Rail lift refurbishment notice and Liverpool Street station map (URLs in `evidence/proof-manifest.json`).
- **Transaction evidence:** deployment, proposal, challenge, and adjudication links in `evidence/proof-manifest.json`.
- **Website / hosted replay:** https://stepfree-liverpool-replay-2026.vercel.app/
- **GitHub Repository evidence:** https://github.com/JWattjr/stepfree
- **Pinned contract source:** https://github.com/JWattjr/stepfree/blob/7367264b497c6df89745f4caa65e2dddce45ab8b/contracts/stepfree.py
- **Verified result:** StudioNet finalized ruling 2. The main passenger lift is the only affected candidate. The eastbound platform journey reaches the main concourse via Broadgate exit and the lifts beside Kiehl’s. The comparison journey uses the P10 service lift, whose inclusion in the proposed outage scope was successfully challenged.
- **Contract source revision:** SHA-256 `1cad79e33372a91235994a031bedaeef23878d39a17ee2392e8049f5520b8e49` for `contracts/stepfree.py`.
- **Decisive transaction:** https://explorer-studio.genlayer.com/tx/0xb9b46fc32880693cce7f1a7ce0ff342d6487f6bfd5cb9661b769776d5cab0f39

## How-to steps

1. Open the hosted replay and select **Baseline**. Check that the eastbound-platform itinerary uses the main passenger lift.
2. Select **Proposal** to see the unverified claim that all four connections were affected.
3. Select **Ruling**. Compare the map and ordered itinerary, the P10 challenge result, and the separate concourse-to-exit journey.
4. Open the current contract address and decisive transaction in the Studio Explorer.

## Expected verification outcome

StudioNet shows finalized ruling 2 and a supported P10 correction. Only the main passenger lift is affected. The eastbound platform journey reaches the main concourse via Broadgate exit and the lifts beside Kiehl’s. The comparison journey still uses the P10 service lift.

Use the GenLayer Explorer Contract type for each address row. Add the final adjudication, hosted replay, source revision, and official records as separate evidence.

## What the evidence establishes

The deployed contract fetches Network Rail’s notice on StudioNet. Validators apply the same passage and phrase checks to four named connections and compare their outputs using strict equality. Deterministic code then recomputes both journeys. The release demonstrates one dated case. The direct tests exercise ambiguous evidence, missing routes, stairs and repeat challenges with controlled inputs. The digests identify the normalized evidence and authored graph. See the [source provenance](provenance.md) for their scope.
