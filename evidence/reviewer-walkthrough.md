# Reviewer walkthrough

**Can the app mark a journey as available when any connection it relies on lacks affirmative evidence?** No. The supported-path search requires affirmative evidence for every step and excludes stairs and connections with unresolved impact. If the remaining path needs an unknown connection, the result is `UNKNOWN`. The map and text itinerary use the same route result.

1. Open the featured replay at 12:00 UTC on 25 November 2026. Review the Network Rail notice, the authored station schematic, and the replay window.
2. Select **Baseline**. The eastbound Circle and Hammersmith & City platforms reach the main concourse via the main passenger lift.
3. Select **Proposal**. Contributor revision 1 claimed that all four modeled connections were affected. Its modeled journey result has no path and is labeled unverified.
4. Select **Ruling**. Revision 2 accepts the P10 correction, lists only the main passenger lift as affected, and routes the eastbound platform journey via Broadgate exit and the lifts beside Kiehl’s. Check that the map follows the four ordered stops.
5. Compare the concourse-to-exit journey. The P10 service lift remains supported. The notice specifically documents that direction during the works.
6. Open the verified Studio Explorer address and the final transaction from the proof manifest. Compare the state JSON with the app and the read-only integration command in the README.

- Hosted replay: https://stepfree-liverpool-replay-2026-mvmfci9r7-wattxs-projects.vercel.app/
- Verified GenLayer Explorer Contract: https://explorer-studio.genlayer.com/address/0x9135fA6F7658533764BbA9fF2300c22599D86eA0
- Final adjudication: https://explorer-studio.genlayer.com/tx/0xb9b46fc32880693cce7f1a7ce0ff342d6487f6bfd5cb9661b769776d5cab0f39
