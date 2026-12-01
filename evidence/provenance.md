# Evidence selection and source access

## Selected case

The build uses Network Rail’s London Liverpool Street passenger-lift refurbishment notice, published 28 October 2026. The notice places the work from 22 November 2026 to an expected reopening in mid-February 2027. The featured replay instant is 25 November 2026 at 12:00 UTC. The exact reopening date is unknown and remains textually qualified.

The selected notice names the affected main passenger lift and documents separate step-free alternatives via the service lift behind platform 10 and the Broadgate lifts. The station diagram is Network Rail’s August 2025 London Liverpool Street station map. The graph is an authored, deliberately small model of those textual paths; it is not represented as Network Rail topology.

## Sources

1. Notice: https://www.networkrailmediacentre.co.uk/news/london-liverpool-street-lift-refurbishment-to-improve-reliability (publication date 2026-10-28; passages used: outage period and lift scope, alternative options, main-concourse routes, Broadgate entry and return routes).
2. Station map: https://www.networkrail.co.uk/wp-content/uploads/2024/08/London-Liverpool-Street-Station-Map.pdf (document date August 2025; page 1 overall map and facilities key).

## Snapshot and graph digests

`source_snapshot_sha256` and `graph_sha256` are recorded in `evidence/manifest.json`. The source snapshot digest covers the local normalized passage/reference record, not the full web-page or PDF bytes. The official source URLs remain the validator fetch targets. The graph digest covers the authored `graph.v1.json` bytes.

## Access report

Browser research confirmed the Network Rail notice and station map are publicly readable. Two early adjudications reached a leader result and finalized Undetermined. The revised contract extracts evidence from the notice's specific article sections and compares the resulting connection classifications and passage IDs. The revised adjudication finalized successfully on StudioNet on 1 December 2026 and the final state confirmed the passenger lift outage and the three documented alternatives. The contract fetches the notice. The physical station layout uses the authored transcription from the map and notice.

## Limits

- The case describes what these selected official records support for the modeled routes on the selected date. It does not establish current conditions or guarantee accessibility or safety.
- The notice provides an expected reopening period rather than a precise end timestamp.
- Network Rail source HTML and PDF were not archived byte-for-byte during evidence selection. The local digests pin the normalized evidence record and authored graph; they do not authenticate the publisher or certify original document bytes.
