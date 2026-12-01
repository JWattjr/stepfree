---
name: StepFree
description: A historical station-route evidence record for transit accessibility review.
colors:
  paper: "#f3f5f4"
  paper-bright: "#fbfcfb"
  ink: "#17242b"
  muted: "#52636a"
  line: "#cbd4d5"
  line-dark: "#829196"
  route-blue: "#14568a"
  route-blue-soft: "#e1eef5"
  outage-red: "#a52c27"
  outage-red-dark: "#7d211e"
  outage-red-soft: "#f4e6e2"
  pending-amber: "#74501b"
  pending-amber-soft: "#f6eedc"
typography:
  display:
    fontFamily: "IBM Plex Sans Condensed, IBM Plex Sans, sans-serif"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  none: "0px"
  small: "4px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.route-blue}"
    textColor: "{colors.paper-bright}"
    rounded: "{rounded.small}"
---

# Design System: StepFree

## Overview

**Creative North Star: “The Historical Route Record.”**

StepFree reads like a carefully indexed station record. A measured construction grid connects the diagram’s fixed IDs to the ordered itinerary, while a dated notice and source register establish what each modeled connection means. IBM Plex Sans Condensed gives the title a clear transit-sign voice; IBM Plex Sans keeps evidence passages comfortable to read, and IBM Plex Mono reserves compact type for IDs, dates, and revisions.

The palette stays close to paper, ink, and station-map blue. Vermilion is reserved for the documented outage, and amber identifies pending review. Surfaces remain flat and borders do most of the grouping. Historical status and uncertainty stay visible beside route results.

**Key Characteristics:**

- One frozen graph supplies both map and ordered text itinerary.
- Every route claim names its source, time window, and revision.
- An unresolved or unknown edge cannot be presented as a supported journey.

## Colors

The palette pairs cool paper and dark ink with route blue, outage red, and a restrained pending amber.

### Primary
- **Station Route Blue** (#14568a): links, active routes, and keyboard focus.
- **Outage Vermilion** (#a52c27): the specifically documented unavailable connection.

### Neutral
- **Record Paper** (#f3f5f4): page background.
- **Bright Paper** (#fbfcfb): primary reading surfaces.
- **Ink** (#17242b): headings and body text.
- **Muted Ink** (#52636a): secondary labels and descriptions.
- **Rule Gray** (#cbd4d5): separators and diagram structure.

### Named Rules
**The Evidence-State Rule.** Blue indicates a selected or supported route; red indicates the documented outage; amber indicates pending review. Do not use color as the only carrier of state.

## Typography

**Display Font:** IBM Plex Sans Condensed, with IBM Plex Sans fallback.
**Body Font:** IBM Plex Sans, sans-serif.
**Label/Mono Font:** IBM Plex Mono, monospace.

**Character:** Condensed display lettering gives the record a station-sign cadence. Humanist sans-serif prose and monospaced metadata distinguish explanation from evidence identifiers without shrinking reading text.

### Hierarchy
- **Display** (700, responsive oversized title, 1 line-height): case and station name.
- **Headline** (600–700, compact): section headings and route outcomes.
- **Title** (500–600): notice, evidence, and journey labels.
- **Body** (400, 16px, 1.5 line-height): source explanations and review copy.
- **Label** (400, 12px, 1.4 line-height): short IDs, dates, and revision metadata.

## Layout

The desktop record uses a wide editorial canvas with a two-column evidence/record index and a dedicated schematic with a neighboring ruling panel. On narrow screens, the purpose-drawn compact schematic precedes the stacked itinerary and evidence. The schematic alone uses a visible construction grid; prose backgrounds stay quiet. Keep route and source labels legible without requiring pinch zoom.

## Elevation & Depth

The system is flat. Thin rules, pale fills, and small status stamps define sections; shadows do not carry hierarchy.

## Shapes

Use square corners for structural regions and a small radius for interactive buttons. Use clear outlines for form controls and a high-contrast three-pixel keyboard focus ring.

## Components

- **Station schematic:** render the selected route and the baseline trace from the same route result used by the ordered itinerary. Show directionality and identify the outage with both pattern and text.
- **Evidence register:** pair each frozen passage ID with a concise paraphrase and a direct source link; distinguish local normalized excerpts from original source bytes.
- **State stamp:** show fixture, live contract read, pending write, challenge, and finalized ruling as distinct states.
- **Route itinerary:** show ordered nodes for supported paths. For `UNKNOWN`, pending, or no modeled path, state that result plainly and do not offer an available-path claim.
- **Wallet actions:** remain secondary to read-only review and save each transaction hash before receipt polling.

## Do's and Don'ts

- Do keep the historical-only warning near the replay and route result.
- Do label the authored station graph as a model, not an agency-issued route graph.
- Do preserve the exact replay interval, graph version, evidence digest, and ruling revision.
- Do show the map and ordered itinerary from the same route object.
- Don't describe a route as available when any required connection lacks affirmative evidence.
- Don't infer current station conditions or promise safe or accessible travel.
- Don't imply a validator ruling exists when the transaction is Undetermined.
