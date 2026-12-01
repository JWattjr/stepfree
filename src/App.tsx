import { useCallback, useEffect, useMemo, useState } from "react";
import { isSuccessful } from "genlayer-js";
import {
  CHAIN_ID,
  CONTRACT_ADDRESS,
  EXPLORER_CONTRACT,
  READ_ONLY,
  connectWallet,
  readCaseState,
  readTransaction,
  submitWrite,
  transactionUrl,
  type StepFreeWriteMethod,
} from "./chain";
import { fixtureState } from "./fixture";
import type { CaseState, NetworkEdge, NetworkNode, PendingWrite, RouteResult } from "./types";

type Stage = "baseline" | "proposal" | "final";
type SourceMode = "chain" | "fixture";

const CONNECTIONS = [
  { id: "MAIN_PASSENGER_LIFT", label: "Main passenger lift", source: "N_OUTAGE", description: "Main concourse ↔ upper level and eastbound platforms" },
  { id: "P10_SERVICE_LIFT", label: "Platform 10 service lift", source: "N_P10_ALTERNATIVE", description: "Main concourse ↔ station exit" },
  { id: "BROADGATE_PRET_LIFTS", label: "Broadgate lifts beside Pret", source: "N_PRET_ALTERNATIVE", description: "Main concourse ↔ exit or eastbound platforms" },
  { id: "BROADGATE_KIEHLS_LIFTS", label: "Broadgate / Kiehl’s lifts", source: "N_BROADGATE_RETURN", description: "Eastbound platforms → Broadgate exit → main concourse" },
];

const PASSAGE_OPTIONS: Record<string, string[]> = {
  MAIN_PASSENGER_LIFT: ["N_OUTAGE", "N_SCOPE"],
  P10_SERVICE_LIFT: ["N_P10_ALTERNATIVE", "N_P10_ENTRY"],
  BROADGATE_PRET_LIFTS: ["N_PRET_ALTERNATIVE", "N_BROADGATE_ENTRY"],
  BROADGATE_KIEHLS_LIFTS: ["N_BROADGATE_RETURN"],
};

const NODE_NAMES: Record<string, string> = Object.fromEntries(fixtureState.nodes.map((node) => [node.id, node.label]));
const INITIAL_PROPOSAL = CONNECTIONS.map((item) => item.id);

function shortAddress(address?: string) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}

function routeStatusCopy(status: string) {
  switch (status) {
    case "SUPPORTED_PATH": return "Supported path in this frozen model";
    case "UNKNOWN": return "Unknown · at least one used connection lacks affirmative evidence";
    case "NO_STEP_FREE_PATH_IN_MODEL": return "No step-free path in this model";
    case "PENDING": return "Pending · no finalized route result";
    case "OUT_OF_WINDOW": return "Outside the selected replay window";
    case "REVISION_NOT_FOUND": return "That ruling revision is not in this record";
    default: return status.replaceAll("_", " ").toLowerCase();
  }
}

function impactCopy(status: string) {
  switch (status) {
    case "SUPPORTED_IMPACT": return "Notice documents this connection as unavailable";
    case "CONTRADICTED_IMPACT": return "Notice lists this connection as an alternative";
    case "INSUFFICIENT_EVIDENCE": return "Notice does not establish its status";
    default: return "Not reviewed on chain";
  }
}

function labelForNode(id: string, state: CaseState) {
  return state.nodes.find((node) => node.id === id)?.label ?? NODE_NAMES[id] ?? id.replaceAll("_", " ").toLowerCase();
}

function getJourneyRoute(journey: CaseState["journeys"][number] | undefined, stage: Stage): RouteResult {
  if (!journey) return { status: "PENDING", node_ids: [], edge_ids: [], connection_ids: [] };
  if (stage === "baseline") return journey.baseline;
  if (stage === "proposal") return journey.proposal;
  return journey.final;
}

function pointsFor(id: string, compact: boolean): [number, number] | undefined {
  const desktop: Record<string, [number, number]> = {
    UPPER_LEVEL: [492, 90],
    MAIN_CONCOURSE: [492, 267],
    EL_PLATFORMS: [147, 266],
    EB_CIRCLE_HC: [838, 266],
    STATION_EXTERIOR: [492, 490],
    BROADGATE_EXIT: [838, 102],
    P10_SERVICE_LIFT: [640, 434],
    PRET_LIFTS: [282, 434],
    KIEHLS_LIFTS: [706, 166],
  };
  const mobile: Record<string, [number, number]> = {
    UPPER_LEVEL: [180, 76],
    MAIN_CONCOURSE: [180, 215],
    EL_PLATFORMS: [64, 215],
    EB_CIRCLE_HC: [296, 215],
    STATION_EXTERIOR: [180, 438],
    BROADGATE_EXIT: [296, 91],
    P10_SERVICE_LIFT: [277, 381],
    PRET_LIFTS: [74, 381],
    KIEHLS_LIFTS: [270, 145],
  };
  return (compact ? mobile : desktop)[id];
}

function pathFromRoute(route: RouteResult, compact: boolean) {
  const points = route.node_ids.map((id) => pointsFor(id, compact)).filter((point): point is [number, number] => Boolean(point));
  if (points.length < 2) return "";
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}

function edgePath(edge: NetworkEdge, compact: boolean) {
  const start = pointsFor(edge.from, compact);
  const end = pointsFor(edge.to, compact);
  if (!start || !end) return "";
  const via = edge.via ? pointsFor(edge.via, compact) : undefined;
  const points = via ? [start, via, end] : [start, end];
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}

function MapCanvas({ state, route, baseline, stage, compact = false }: {
  state: CaseState;
  route: RouteResult;
  baseline: RouteResult;
  stage: Stage;
  compact?: boolean;
}) {
  const viewBox = compact ? "0 0 360 510" : "0 0 1000 590";
  const isFinalView = stage === "final";
  const markerId = compact ? "arrow-head-mobile" : "arrow-head-desktop";
  return (
    <svg
      className={`station-map ${compact ? "station-map--compact" : "station-map--wide"}`}
      viewBox={viewBox}
      role="img"
      aria-labelledby={`map-title-${markerId} map-description-${markerId}`}
    >
      <title id={`map-title-${markerId}`}>Authored Liverpool Street station route diagram</title>
      <desc id={`map-description-${markerId}`}>The same frozen station graph used for the text itinerary. The main passenger lift is the notice edge under review.</desc>
      <defs>
        <pattern id={`grid-${markerId}`} width={compact ? "18" : "24"} height={compact ? "18" : "24"} patternUnits="userSpaceOnUse">
          <path d={`M ${compact ? 18 : 24} 0 L 0 0 0 ${compact ? 18 : 24}`} fill="none" stroke="#d8e0e2" strokeWidth="0.8" />
        </pattern>
        <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L0,6 L6,3 z" fill="#83919a" />
        </marker>
      </defs>
      <rect x="0" y="0" width={compact ? "360" : "1000"} height={compact ? "510" : "590"} fill={`url(#grid-${markerId})`} />
      <g className="map-edges" aria-hidden="true">
        {state.edges.map((edge) => {
          const d = edgePath(edge, compact);
          if (!d) return null;
          const isFocus = edge.connectionId === "MAIN_PASSENGER_LIFT";
          const unknown = edge.baselineEvidence !== "SUPPORTED";
          return (
            <path
              key={edge.id}
              d={d}
              className={`map-edge ${isFocus ? "map-edge--outage" : ""} ${unknown ? "map-edge--unknown" : ""}`}
              markerEnd={edge.directionality === "forward" ? `url(#${markerId})` : undefined}
            />
          );
        })}
      </g>
      {isFinalView && baseline.status === "SUPPORTED_PATH" && (
        <path className="route-trace route-trace--baseline" d={pathFromRoute(baseline, compact)} aria-hidden="true" />
      )}
      {route.status === "SUPPORTED_PATH" && (
        <path className="route-trace route-trace--active" d={pathFromRoute(route, compact)} aria-hidden="true" />
      )}
      {route.status === "UNKNOWN" && (
        <path className="route-trace route-trace--unknown" d={pathFromRoute(route, compact)} aria-hidden="true" />
      )}
      <g className="map-nodes">
        {state.nodes.map((node: NetworkNode) => {
          const point = pointsFor(node.id, compact);
          if (!point) return null;
          const [x, y] = point;
          const nodeCode = node.id.replaceAll("_", " ");
          const isPlace = !node.id.includes("LIFT") && node.id !== "PRET_LIFTS" && node.id !== "KIEHLS_LIFTS";
          const width = compact ? (isPlace ? 108 : 94) : (isPlace ? 200 : 176);
          const height = compact ? 42 : 52;
          const label = compact ? nodeCode.slice(0, 21) : nodeCode;
          return (
            <g key={node.id} transform={`translate(${x - width / 2} ${y - height / 2})`}>
              <rect className={`map-node ${node.id === "MAIN_PASSENGER_LIFT" ? "map-node--outage" : ""}`} width={width} height={height} rx="2" />
              <text x={width / 2} y={compact ? 17 : 20} textAnchor="middle" className="map-node__code">{label}</text>
              <text x={width / 2} y={compact ? 32 : 39} textAnchor="middle" className="map-node__label">
                {compact ? node.label.replace("Mainline station ", "").slice(0, 27) : node.label.slice(0, 31)}
              </text>
            </g>
          );
        })}
      </g>
      {stage !== "baseline" && (
        <g className="outage-callout" transform={compact ? "translate(10 10)" : "translate(28 24)"}>
          <rect width={compact ? 146 : 194} height={compact ? 30 : 34} rx="2" />
          <text x="10" y={compact ? 20 : 22}>LIFT OUTAGE · N_OUTAGE</text>
        </g>
      )}
    </svg>
  );
}

function RouteItinerary({ route, state, title }: { route: RouteResult; state: CaseState; title: string }) {
  return (
    <section className="itinerary" aria-labelledby={`itinerary-${title.replaceAll(" ", "-")}`}>
      <div className="itinerary__head">
        <h3 id={`itinerary-${title.replaceAll(" ", "-")}`}>{title}</h3>
        <span className={`route-tag route-tag--${route.status.toLowerCase()}`}>{routeStatusCopy(route.status)}</span>
      </div>
      {route.node_ids.length > 0 ? (
        <ol>
          {route.node_ids.map((id, index) => (
            <li key={`${id}-${index}`}>
              <span className="itinerary__index">{String(index + 1).padStart(2, "0")}</span>
              <span>{labelForNode(id, state)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="itinerary__empty">{route.status === "NO_STEP_FREE_PATH_IN_MODEL" ? "The reviewed model contains no supported step-free path for this stage." : route.status === "UNKNOWN" ? "A required connection needs more affirmative evidence before this route can be reported." : "No finalized route result is available for this stage."}</p>
      )}
      {route.connection_ids.length > 0 && (
        <p className="connection-strip">Connections used: {route.connection_ids.join(" · ")}</p>
      )}
    </section>
  );
}

function CandidateList({ state }: { state: CaseState }) {
  const results = state.ruling.candidateResults ?? [];
  return (
    <section className="candidate-list" aria-labelledby="candidate-heading">
      <div className="section-heading">
        <h2 id="candidate-heading">Connection scope</h2>
        <span>{state.rulingRevision > 0 ? `RULING R${state.rulingRevision}` : "AWAITING RULING"}</span>
      </div>
      {CONNECTIONS.map((connection) => {
        const outcome = results.find((row) => row.connection_id === connection.id);
        const pendingProposal = state.proposal.affectedConnectionIds?.includes(connection.id);
        return (
          <div className="candidate-row" key={connection.id}>
            <div className="candidate-row__body">
              <strong>{connection.label}</strong>
              <span>{connection.description}</span>
            </div>
            <span className={`impact-label impact-label--${outcome?.status ?? "UNREVIEWED"}`}>
              {impactCopy(outcome?.status ?? (pendingProposal ? "UNVERIFIED" : ""))}
            </span>
            <a className="passage-link" href={`#${outcome?.passage_id ?? connection.source}`}>
              {outcome?.passage_id ? `notice#${outcome.passage_id}` : pendingProposal ? "proposal · unverified" : "no chain result"}
            </a>
          </div>
        );
      })}
      <p className="scope-note">“Not covered by this notice” is a scope result. It does not establish that a connection is usable today.</p>
    </section>
  );
}

function HistoryList({ state }: { state: CaseState }) {
  const history = useMemo(() => {
    return state.history.map((entry) => {
      try { return JSON.parse(entry) as Record<string, unknown>; } catch { return { status: "Stored record", claim: entry }; }
    });
  }, [state.history]);
  if (!history.length) return null;
  return (
    <ol className="history-list">
      {history.map((entry, index) => (
        <li key={`${String(entry.kind ?? entry.status)}-${index}`}>
          <span className="history-list__mark" aria-hidden="true" />
          <div>
            <strong>{String(entry.kind ?? entry.status ?? "Record update").replaceAll("_", " ")}</strong>
            <span>{String(entry.claim ?? entry.challengeId ?? `Revision ${entry.revision ?? index + 1}`)}</span>
          </div>
          <time>{String(entry.revision ?? "")}</time>
        </li>
      ))}
    </ol>
  );
}

function App() {
  const [state, setState] = useState<CaseState>(fixtureState);
  const [sourceMode, setSourceMode] = useState<SourceMode>("fixture");
  const [chainError, setChainError] = useState("");
  const [stage, setStage] = useState<Stage>("final");
  const [walletAddress, setWalletAddress] = useState("");
  const [walletClient, setWalletClient] = useState<ReturnType<typeof import("genlayer-js").createClient> | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(INITIAL_PROPOSAL);
  const [proposalClaim, setProposalClaim] = useState("The notice affects every modeled lift route at this interchange.");
  const [challengeConnection, setChallengeConnection] = useState("P10_SERVICE_LIFT");
  const [challengePassage, setChallengePassage] = useState("N_P10_ALTERNATIVE");
  const [challengeClaim, setChallengeClaim] = useState("The notice lists this service lift as an alternative during the work.");
  const [pending, setPending] = useState<PendingWrite | null>(() => {
    try { return JSON.parse(localStorage.getItem("stepfree.pending-write") ?? "null") as PendingWrite | null; } catch { return null; }
  });
  const [lastReceipt, setLastReceipt] = useState<PendingWrite | null>(() => {
    try { return JSON.parse(sessionStorage.getItem("stepfree.last-receipt") ?? "null") as PendingWrite | null; } catch { return null; }
  });
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [connecting, setConnecting] = useState(false);

  const refresh = useCallback(async () => {
    if (!CONTRACT_ADDRESS) {
      setSourceMode("fixture");
      setChainError("The deployed contract address has not been added to this build.");
      return;
    }
    try {
      const next = await readCaseState();
      setState(next);
      setSourceMode("chain");
      setChainError("");
      if (next.proposal?.affectedConnectionIds) setSelectedIds(next.proposal.affectedConnectionIds);
    } catch (error) {
      setSourceMode("fixture");
      setChainError(error instanceof Error ? error.message : "StudioNet read failed.");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const submit = useCallback(async (method: StepFreeWriteMethod, args: (string | number | boolean)[]) => {
    if (!walletClient) {
      setActionError("Connect a wallet before submitting a chain action.");
      return;
    }
    if (!CONTRACT_ADDRESS) {
      setActionError("This build has no deployed contract address, so chain writes are disabled.");
      return;
    }
    if (pending) {
      setActionError("A transaction is still being checked. Wait for its result before submitting another write.");
      return;
    }
    setActionError("");
    setActionNotice("");
    try {
      const nextPending = await submitWrite(walletClient, method, args);
      setPending(nextPending);
      setActionNotice("Transaction submitted. Its hash is saved while GenLayer consensus runs.");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Wallet action failed.");
    }
  }, [walletClient, pending]);

  useEffect(() => {
    if (!pending?.hash) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const transaction = await readTransaction(pending.hash);
        if (stopped) return;
        const rawStatus = transaction?.statusName ?? "PENDING";
        const lifecycle = transaction?.lifecycle;
        const outcome = lifecycle && "outcome" in lifecycle ? lifecycle.outcome : undefined;
        const next = { ...pending, status: rawStatus };
        setPending(next);
        const terminal = rawStatus === "FINALIZED" || rawStatus === "CANCELED";
        if (terminal) {
          const completed = { ...next, status: rawStatus };
          setLastReceipt(completed);
          sessionStorage.setItem("stepfree.last-receipt", JSON.stringify(completed));
          localStorage.removeItem("stepfree.pending-write");
          setPending(null);
          if (transaction && isSuccessful(transaction) && outcome !== "undetermined") {
            setActionNotice("Consensus finalized this transaction. Refreshing the contract record.");
            await refresh();
          } else {
            const reason = outcome ?? transaction?.txExecutionResultName ?? rawStatus;
            setActionError(`Transaction ended without a successful write (${reason}). The receipt is available below.`);
            await refresh();
          }
          return;
        }
      } catch (error) {
        if (!stopped) setPending((current) => current ? { ...current, status: "STATUS_CHECK_RETRYING" } : current);
      }
      if (!stopped) timer = setTimeout(poll, 8000);
    };
    void poll();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [pending?.hash, refresh]);

  async function onConnect() {
    setConnecting(true);
    setActionError("");
    try {
      const connected = await connectWallet();
      setWalletAddress(connected.address);
      setWalletClient(connected.client);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not connect the wallet.");
    } finally {
      setConnecting(false);
    }
  }

  function toggleConnection(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  const affectedJourney = state.journeys.find((journey) => journey.id === "PLATFORM_TO_MAIN_CONCOURSE");
  const comparisonJourney = state.journeys.find((journey) => journey.id === "MAIN_CONCOURSE_TO_EXIT");
  const activeRoute = getJourneyRoute(affectedJourney, stage);
  const stageTitle = stage === "baseline"
    ? "Baseline"
    : stage === "proposal"
      ? state.proposalRevision ? `Contributor proposal · r${state.proposalRevision}` : "Contributor proposal · not filed"
      : state.rulingRevision ? `Validator ruling · r${state.rulingRevision}` : "Validator ruling · pending";
  const challengeOpen = state.status === "CHALLENGED";
  const canChallenge = Boolean(state.proposalRevision) && state.status === "PROPOSED";
  const isFinalized = state.status === "FINALIZED" && Boolean(state.rulingRevision);
  const challengeActor = state.challenge.challenger ?? "";

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="StepFree home">
          <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
          <span>StepFree</span>
        </a>
        <div className="topbar__record">RECORD <b>LST / 026</b><span className="topbar__slash">/</span> GENLAYER STUDIONET</div>
        <div className="topbar__actions">
          {EXPLORER_CONTRACT && <a className="contract-link" href={EXPLORER_CONTRACT} target="_blank" rel="noreferrer">Contract explorer <ExternalArrow /></a>}
          {!READ_ONLY && <button className={`wallet-button ${walletAddress ? "wallet-button--connected" : ""}`} onClick={onConnect} disabled={connecting || Boolean(walletAddress)}>
            <span className="wallet-dot" />{connecting ? "Connecting…" : walletAddress ? shortAddress(walletAddress) : "Connect wallet"}
          </button>}
        </div>
      </header>

      <main id="top">
        <section className="record-heading" aria-labelledby="record-title">
          <div className="record-heading__main">
            <div className="network-strip"><span className="network-dot" /> {sourceMode === "chain" ? "LIVE CONTRACT READ · FINALIZED STATE" : "LOCAL EVIDENCE FIXTURE · NOT A CHAIN READ"}</div>
            <h1 id="record-title">Liverpool Street<br /><em>lift outage replay</em></h1>
            <p className="record-summary">A route record for a day during the documented lift outage, which began on 22 November 2026. See which step-free paths the notice affects in this historical replay.</p>
          </div>
          <div className="date-stamp" aria-label="Historical replay date November 25, 2026">
            <span>HISTORICAL REPLAY</span>
            <strong>25</strong>
            <div><b>NOV</b><span>2026</span></div>
            <small>12:00 UTC · 1 DAY WINDOW</small>
          </div>
        </section>

        <aside className="history-warning" role="note">
          <span className="warning-symbol" aria-hidden="true">!</span>
          <p><strong>Historical record only.</strong> This replay is not live navigation and does not establish current station conditions or guarantee safe or accessible travel.</p>
          {sourceMode === "chain" ? <a href={EXPLORER_CONTRACT} target="_blank" rel="noreferrer">Read contract state <ExternalArrow /></a> : <span className="fixture-label">FIXTURE</span>}
        </aside>

        <section className="case-grid">
          <article className="notice-record" aria-labelledby="notice-heading">
            <div className="section-heading"><h2 id="notice-heading">Notice under review</h2><span>NETWORK RAIL · 28 OCT 2026</span></div>
            <blockquote id="N_OUTAGE">“While the refurbishment work is taking place, the lift will be unavailable for use.”</blockquote>
            <div className="notice-meta">
              <div><span>WORK START</span><strong>22 Nov 2026</strong></div>
              <div><span>EXPECTED REOPENING</span><strong>Mid-Feb 2027</strong><small>Exact date not stated</small></div>
              <a href={state.noticeUrl} target="_blank" rel="noreferrer">Open official notice <ExternalArrow /></a>
            </div>
            <p className="notice-scope">The notice names one main passenger lift serving the main concourse, upper level, Elizabeth line and eastbound Tube platforms. The model checks four specific connections against the same notice.</p>
          </article>
          <aside className="record-index" aria-label="Evidence record details">
            <div className="section-heading"><h2>Record index</h2><span>{state.caseId}</span></div>
            <dl>
              <div><dt>Replay interval</dt><dd>25 Nov 2026, 00:00 UTC<br />to 26 Nov, 00:00 UTC (exclusive)</dd></div>
              <div><dt>Graph</dt><dd>{state.graphVersion}</dd></div>
              <div><dt>Evidence</dt><dd>{state.evidenceVersion.slice(0, 18)}…</dd></div>
              <div><dt>Network</dt><dd>{sourceMode === "chain" ? `StudioNet · ${CHAIN_ID}` : "Local fixture"}</dd></div>
            </dl>
            <a className="map-source" href="https://www.networkrail.co.uk/wp-content/uploads/2024/08/London-Liverpool-Street-Station-Map.pdf" target="_blank" rel="noreferrer">
              <span className="map-source__icon" aria-hidden="true"><MapIcon /></span>
              <span><b>Station map · p. 1</b><small>Network Rail · Aug 2025</small></span>
              <ExternalArrow />
            </a>
            <p className="source-note">Station graph transcribed for this replay from the cited notice and map. It is not an agency-issued route graph.</p>
          </aside>
        </section>

        <section className="replay-workbench" aria-labelledby="replay-heading">
          <div className="workbench-head">
            <div>
              <h2 id="replay-heading">Route replay</h2>
              <p>Eastbound Circle / Hammersmith &amp; City → main concourse</p>
            </div>
            <button className="refresh-button" onClick={() => void refresh()} aria-label="Refresh contract state" title="Refresh contract state"><RefreshIcon /></button>
          </div>
          <div className="stage-switch" role="tablist" aria-label="Select route record revision">
            <button role="tab" aria-selected={stage === "baseline"} onClick={() => setStage("baseline")}><span>01</span> Baseline</button>
            <button role="tab" aria-selected={stage === "proposal"} onClick={() => setStage("proposal")}><span>02</span> Proposal <small>{state.proposalRevision ? `r${state.proposalRevision} · unverified` : "not filed"}</small></button>
            <button role="tab" aria-selected={stage === "final"} onClick={() => setStage("final")}><span>03</span> Ruling <small>{isFinalized ? `r${state.rulingRevision} · finalized` : "pending"}</small></button>
          </div>
          <div className="workbench-body">
            <div className="diagram-column">
              <div className="diagram-title"><span>STATION SCHEMATIC</span><b>{stageTitle}</b></div>
              <div className="diagram-frame">
                <MapCanvas state={state} route={activeRoute} baseline={affectedJourney?.baseline ?? activeRoute} stage={stage} />
                <MapCanvas state={state} route={activeRoute} baseline={affectedJourney?.baseline ?? activeRoute} stage={stage} compact />
              </div>
              <div className="map-legend" aria-label="Map legend">
                <span><i className="legend-line legend-line--active" />Selected path</span>
                <span><i className="legend-line legend-line--baseline" />Baseline trace</span>
                <span><i className="legend-line legend-line--outage" />Notice outage · main passenger lift</span>
                <span><i className="legend-arrow" />One-way step-free connection</span>
              </div>
              <RouteItinerary route={activeRoute} state={state} title={`Ordered itinerary · ${stageTitle}`} />
            </div>
            <aside className="ruling-column">
              <div className="ruling-stamp">
                <span>{isFinalized ? "FINALIZED RULING" : state.status === "CHALLENGED" ? "CHALLENGE OPEN" : "REVIEW STATE"}</span>
                <strong>{isFinalized ? `R${state.rulingRevision}` : state.status}</strong>
                <small>{sourceMode === "chain" ? "Read from StudioNet" : "Authored preview fixture"}</small>
              </div>
              <h3>{activeRoute.status === "SUPPORTED_PATH" ? "A step-free path remains in this model" : activeRoute.status === "NO_STEP_FREE_PATH_IN_MODEL" ? "No step-free path in this model" : activeRoute.status === "UNKNOWN" ? "The route needs more evidence" : "Ruling still pending"}</h3>
              <p>{stage === "final" && isFinalized
                ? `Connections marked affected: ${state.ruling.affectedConnectionIds?.join(", ") || "none"}. Route result: ${routeStatusCopy(affectedJourney?.final.status ?? "PENDING")}.`
                : stage === "final"
                  ? state.status === "CHALLENGED" ? "No finalized route result is available while the challenge is unresolved." : "No finalized route result has been committed."
                  : stage === "proposal"
                  ? "A contributor’s scope claim is shown for review. It has not become an accepted interpretation."
                  : "The baseline path uses the main passenger lift before the notice is applied."}</p>
              {stage === "final" && isFinalized && state.ruling.challengeStatus && (
                <div className="challenge-outcome"><span>CHALLENGE · {state.ruling.challengedConnectionId ?? state.challenge.connectionId ?? "CONNECTION"}</span><b>{state.ruling.challengeStatus.replaceAll("_", " ")}</b><small>Evidence reference: {state.challenge.evidenceReference ?? "Not recorded"}</small></div>
              )}
              <div className="revision-sequence">
                <span className={stage === "baseline" ? "is-current" : ""}><b>BASELINE</b><small>Main lift in path</small></span>
                <span className={stage === "proposal" ? "is-current" : ""}><b>PROPOSAL R{state.proposalRevision || 1}</b><small>{state.proposal.affectedConnectionIds?.length ? `${state.proposal.affectedConnectionIds.length} connections claimed` : "No connections claimed"}</small></span>
                <span className={isFinalized && stage === "final" ? "is-current" : ""}><b>RULING {isFinalized ? `R${state.rulingRevision}` : "PENDING"}</b><small>{isFinalized ? routeStatusCopy(affectedJourney?.final.status ?? "PENDING") : "No finalized route result"}</small></span>
              </div>
            </aside>
          </div>
          <div className="comparison-band">
            <div className="comparison-band__label"><span>COMPARISON JOURNEY</span><strong>Main concourse → station exit</strong><small>Distinct origin and destination</small></div>
            <div className="comparison-band__route">
              <span className="mini-route-label">BASELINE</span>
              <b>{comparisonJourney?.baseline.status === "SUPPORTED_PATH" ? comparisonJourney.baseline.connection_ids.join(" → ") : routeStatusCopy(comparisonJourney?.baseline.status ?? "PENDING")}</b>
              <small>Affirmative notice passage · N_P10_ALTERNATIVE</small>
            </div>
            <div className="comparison-band__route">
              <span className="mini-route-label">{isFinalized ? `RULING R${state.rulingRevision}` : "AFTER PROPOSAL"}</span>
              <b>{comparisonJourney ? routeStatusCopy(isFinalized ? comparisonJourney.final.status : comparisonJourney.proposal.status) : "No journey record"}</b>
              <small>{isFinalized ? comparisonJourney?.final.connection_ids.join(" → ") || "No connection path" : "Proposal only; not a finalized result"}</small>
            </div>
          </div>
        </section>

        <section className="evidence-columns" aria-label="Ruling and connection evidence">
          <CandidateList state={state} />
          <section className="evidence-panel" aria-labelledby="evidence-heading">
            <div className="section-heading"><h2 id="evidence-heading">Source passages</h2><span>FROZEN BEFORE REVIEW</span></div>
            <article id="N_SCOPE"><b>N_SCOPE · MAIN PASSENGER LIFT</b><p>The notice identifies the main concourse, upper level, Elizabeth line and eastbound Tube platforms as the lift’s served areas.</p></article>
            <article id="N_P10_ALTERNATIVE"><b>N_P10_ALTERNATIVE · PLATFORM 10</b><p>For travel from the main concourse to the exit during works, the notice names the service lift at the back of platform 10.</p></article>
            <article id="N_P10_ENTRY"><b>N_P10_ENTRY · SERVICE LIFT ENTRY</b><p>For travel from outside to the main concourse, the notice lists the upper level service lift as an option.</p></article>
            <article id="N_PRET_ALTERNATIVE"><b>N_PRET_ALTERNATIVE · BROADGATE / PRET</b><p>The notice lists lifts beside Pret for exiting and for reaching the Elizabeth line and eastbound Circle / Hammersmith &amp; City platforms.</p></article>
            <article id="N_BROADGATE_RETURN"><b>N_BROADGATE_RETURN · KIEHL’S</b><p>From the eastbound platforms, the stated route uses the Broadgate exit and the lifts beside Kiehl’s to reach the main concourse.</p></article>
            <article id="N_BROADGATE_ENTRY"><b>N_BROADGATE_ENTRY · OUTSIDE TO PLATFORMS</b><p>The notice directs passengers entering from outside toward the Elizabeth line and eastbound platforms to use the Broadgate entrance.</p></article>
            <p className="evidence-caveat">Passage summaries are a local normalized record; the originals are linked above. Digests cover the local normalized evidence, not the original remote page or PDF bytes.</p>
          </section>
        </section>

        <section className="action-zone" aria-labelledby="actions-heading">
          <div className="action-zone__intro">
            <div className="section-heading"><h2 id="actions-heading">Participate in the record</h2><span>WALLET ACTIONS</span></div>
            <p>{READ_ONLY ? "This preview shows the current contract record. Wallet actions are disabled in this build." : "Reads are open. A wallet is only needed to add a proposal, challenge, or adjudication transaction."}</p>
            {!CONTRACT_ADDRESS && <p className="inline-alert">The address is not configured in this build. Writes are disabled until deployment completes.</p>}
            {chainError && CONTRACT_ADDRESS && <p className="inline-alert">Chain read failed: {chainError}. The labeled local fixture remains on screen.</p>}
          </div>
          <div className="action-grid">
            <details className="action-panel" open>
              <summary><span>01 / PROPOSE</span><b>Scope the notice</b><small>Unverified until validators review it</small></summary>
              <div className="action-panel__body">
                <fieldset disabled={Boolean(pending)}>
                  <legend>Connections claimed as affected</legend>
                  {CONNECTIONS.map((connection) => (
                    <label className="check-row" key={connection.id}>
                      <input type="checkbox" checked={selectedIds.includes(connection.id)} onChange={() => toggleConnection(connection.id)} />
                      <span><b>{connection.label}</b><small>{connection.id}</small></span>
                    </label>
                  ))}
                </fieldset>
                <label className="field-label">Contributor’s claim
                  <textarea value={proposalClaim} maxLength={280} onChange={(event) => setProposalClaim(event.target.value)} />
                </label>
                <button className="submit-button" onClick={() => void submit("propose_interpretation", [state.graphVersion, state.evidenceVersion, ...CONNECTIONS.map((connection) => selectedIds.includes(connection.id)), proposalClaim])} disabled={!walletAddress || !CONTRACT_ADDRESS || Boolean(pending) || !selectedIds.length}>Submit interpretation <ArrowIcon /></button>
              </div>
            </details>
            <details className="action-panel">
              <summary><span>02 / CHALLENGE</span><b>Correct an overbroad claim</b><small>Bind it to a proposal revision and a notice passage</small></summary>
              <div className="action-panel__body">
                <label className="field-label">Candidate connection
                  <select value={challengeConnection} onChange={(event) => { setChallengeConnection(event.target.value); setChallengePassage(PASSAGE_OPTIONS[event.target.value]?.[0] ?? ""); }}>
                    {CONNECTIONS.map((connection) => <option key={connection.id} value={connection.id}>{connection.id}</option>)}
                  </select>
                </label>
                <label className="field-label">Notice passage
                  <select value={challengePassage} onChange={(event) => setChallengePassage(event.target.value)}>
                    {(PASSAGE_OPTIONS[challengeConnection] ?? []).map((passage) => <option key={passage} value={passage}>notice#{passage}</option>)}
                  </select>
                </label>
                <label className="field-label">Challenge claim
                  <textarea value={challengeClaim} maxLength={280} onChange={(event) => setChallengeClaim(event.target.value)} />
                </label>
                <button className="submit-button" onClick={() => void submit("challenge_interpretation", [state.proposalRevision, state.graphVersion, state.evidenceVersion, challengeConnection, `notice#${challengePassage}`, challengeClaim])} disabled={!walletAddress || !CONTRACT_ADDRESS || !canChallenge || Boolean(pending)}>Submit challenge <ArrowIcon /></button>
                {!canChallenge && <p className="form-help">A challenge is available after a proposal is on chain and no other challenge is open.</p>}
              </div>
            </details>
            <details className="action-panel">
              <summary><span>03 / ADJUDICATE</span><b>Ask validators to review</b><small>Re-fetches the official notice and compares independent judgments</small></summary>
              <div className="action-panel__body">
                <p className="adjudication-copy">Validators independently fetch the same Network Rail notice, classify the four frozen connections, cite one allowed notice passage for each, and compare their results. Deterministic code applies the accepted scope to the fixed graph.</p>
                <button className="submit-button" onClick={() => void submit("advance_adjudication", [state.proposalRevision, state.graphVersion, state.evidenceVersion])} disabled={!walletAddress || !CONTRACT_ADDRESS || !challengeOpen || Boolean(pending)}>Advance adjudication <ArrowIcon /></button>
                {challengeOpen && challengeActor.toLowerCase() === walletAddress.toLowerCase() && (
                  <button className="text-button" onClick={() => void submit("abandon_challenge", [state.proposalRevision, state.challenge.id ?? ""])} disabled={Boolean(pending)}>Abandon this challenge</button>
                )}
                {!challengeOpen && <p className="form-help">An open challenge is required before validators can adjudicate.</p>}
              </div>
            </details>
          </div>
          {(actionError || actionNotice) && <p className={actionError ? "action-feedback action-feedback--error" : "action-feedback"} role="status">{actionError || actionNotice}</p>}
          {pending && (
            <div className="pending-record" role="status" aria-live="polite">
              <span className="pending-pulse" />
              <div><b>{pending.method.replaceAll("_", " ")} · {pending.status.replaceAll("_", " ")}</b><small>Hash saved before receipt polling. Do not resubmit while this action is pending.</small></div>
              <a href={transactionUrl(pending.hash)} target="_blank" rel="noreferrer">View transaction <ExternalArrow /></a>
            </div>
          )}
          {lastReceipt && (
            <div className="receipt-record">
              <div><b>Last receipt · {lastReceipt.method.replaceAll("_", " ")}</b><span>{lastReceipt.status}</span><small>{lastReceipt.hash}</small></div>
              <a href={transactionUrl(lastReceipt.hash)} target="_blank" rel="noreferrer">Open receipt <ExternalArrow /></a>
            </div>
          )}
          <HistoryList state={state} />
        </section>

        <footer className="page-footer">
          <a className="brand brand--footer" href="#top"><span className="brand-mark" aria-hidden="true"><span /><span /><span /></span><span>StepFree</span></a>
          <p>Historical evidence review · Authored graph · No current travel guarantee</p>
          {EXPLORER_CONTRACT && <a href={EXPLORER_CONTRACT} target="_blank" rel="noreferrer">GenLayer Explorer Contract <ExternalArrow /></a>}
        </footer>
      </main>
    </div>
  );
}

function ExternalArrow() {
  return <svg className="icon icon--external" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V10M8 2h6v6M14 2 6.5 9.5" /></svg>;
}

function ArrowIcon() {
  return <svg className="icon" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M9 4l5 5-5 5" /></svg>;
}

function RefreshIcon() {
  return <svg className="icon icon--refresh" viewBox="0 0 20 20" aria-hidden="true"><path d="M16.7 7A7 7 0 0 0 4.3 5.4L3 7m0-4v4h4M3.3 13A7 7 0 0 0 15.7 14.6L17 13m0 4v-4h-4" /></svg>;
}

function MapIcon() {
  return <svg className="icon icon--map" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" /></svg>;
}

export default App;

