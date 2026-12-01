# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, and Vite. This stack is inferred from the brief’s delegated library choice and the need for a browser application.

## Users

Transit riders and accessibility reviewers inspect how a dated notice affects a particular station path. Contributors can propose or challenge a documented interpretation. Reviewers can reproduce the route calculation and inspect the evidence and on-chain receipt without connecting a wallet.

## Product Purpose

StepFree replays a historical transit-accessibility notice against one frozen station graph. GenLayer validators decide which documented connections the notice covers. Deterministic graph traversal applies that result to named origin-to-destination journeys. Success means the scope, sources, versions, ruling, and resulting paths can be inspected and reproduced.

## Positioning

The product separates validator judgment about a notice’s scope from deterministic route calculation. It reports only what the selected records support for the modeled paths during the selected period.

## Operating Context

The default page opens to a dated replay without a wallet. Reviewers can follow the evidence, see the baseline path and contributor proposal, inspect the finalized correction, and read the same route as an ordered itinerary. Wallet-backed controls support proposal, challenge, and adjudication writes.

## Capabilities and Constraints

- This is a historical replay, never live navigation or a guarantee that any route is safe or accessible today.
- The case binds one graph version, one evidence version, the notice period, candidate connection IDs, and a selected replay date.
- Validators may return supported impact, contradicted impact, or insufficient evidence for fixed candidate connections. They cannot add edges or choose a route in free-form text.
- “Not covered by the notice” and “affirmatively supported as usable” are different states. An unknown graph segment can make a journey result unknown.
- A displayed alternative needs affirmative evidence. Stairs are excluded from step-free paths.
- The graph is an authored interpretation of official textual directions and a station diagram; it is not agency-issued topology.
- The notice gives an expected return period (“mid-February 2027”), not an exact reopening date.
- The application is English-only for this build. The brief does not specify a hosting provider; use an authenticated free preview only if available.
- The initial broad interpretation is a clearly labeled seeded contributor proposal, not a claimed or fabricated validator judgment.

## Evidence on Hand

- Selected record: Network Rail’s Liverpool Street lift-refurbishment notice, dated 28 October 2026. It states that the passenger lift is unavailable from 22 November 2026, gives an expected reopening in mid-February 2027, and lists alternative step-free routes using other lifts.
- Selected layout reference: Network Rail’s London Liverpool Street station map, August 2025. The detailed edge claims come from the 2026 textual route instructions; the graph is authored for this demonstration.
- Source-access from GenLayer validators remains unverified until the early semantic probe runs. Do not describe a source as validator-reachable before then.

## Product Principles

1. Name the exact connection a notice covers.
2. Show the source and date behind every modeled edge.
3. Keep interpretation separate from deterministic routing.
4. Mark missing evidence as unknown instead of guessing.
5. Preserve the proposal, challenge, ruling revision, and route change.

## Accessibility & Inclusion

The map and ordered text itinerary must convey the same result. Labels and route shape must remain understandable without color. The replay must stay legible on a phone without pinch-to-zoom, and the page must support keyboard navigation.
