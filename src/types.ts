export type RouteStatus =
  | "SUPPORTED_PATH"
  | "UNKNOWN"
  | "NO_STEP_FREE_PATH_IN_MODEL"
  | "PENDING"
  | "OUT_OF_WINDOW"
  | "REVISION_NOT_FOUND";

export interface RouteResult {
  status: RouteStatus | string;
  node_ids: string[];
  edge_ids: string[];
  connection_ids: string[];
  scope?: string;
  revision?: number;
  replayAt?: string;
}

export interface JourneyState {
  id: string;
  label: string;
  origin: string;
  destination: string;
  baseline: RouteResult;
  proposal: RouteResult;
  final: RouteResult;
  comparison: boolean;
}

export interface NetworkNode {
  id: string;
  label: string;
}

export interface NetworkEdge {
  id: string;
  from: string;
  to: string;
  connectionId: string;
  directionality: "both" | "forward" | string;
  baselineEvidence: "SUPPORTED" | "UNKNOWN" | string;
  mode: string;
  sourcePassageId: string;
  via: string;
}

export interface CandidateResult {
  connection_id: string;
  status: "SUPPORTED_IMPACT" | "CONTRADICTED_IMPACT" | "INSUFFICIENT_EVIDENCE" | string;
  passage_id: string;
}

export interface ProposalRecord {
  revision?: number;
  kind?: string;
  status?: string;
  graphVersion?: string;
  evidenceVersion?: string;
  affectedConnectionIds?: string[];
  claim?: string;
  proposer?: string;
}

export interface ChallengeRecord {
  id?: string;
  targetRevision?: number;
  status?: string;
  connectionId?: string;
  evidenceReference?: string;
  claim?: string;
  challenger?: string;
  result?: string;
}

export interface RulingRecord {
  revision?: number;
  status?: string;
  supersedesProposalRevision?: number;
  challengeId?: string;
  challengeStatus?: string;
  challengedConnectionId?: string;
  candidateResults?: CandidateResult[];
  affectedConnectionIds?: string[];
  unknownConnectionIds?: string[];
  graphVersion?: string;
  evidenceVersion?: string;
  noticeStart?: string;
  noticeExpectedEnd?: string;
  replayWindowStart?: string;
  replayWindowEnd?: string;
  replayAt?: string;
  noticeUrl?: string;
}

export interface CaseState {
  caseId: string;
  status: string;
  network: string;
  graphVersion: string;
  evidenceVersion: string;
  noticeUrl: string;
  noticeStart: string;
  noticeExpectedEnd: string;
  replayAt: string;
  replayWindowStart: string;
  replayWindowEnd: string;
  proposalRevision: number;
  proposal: ProposalRecord;
  challenge: ChallengeRecord;
  rulingRevision: number;
  ruling: RulingRecord;
  history: string[];
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  journeys: JourneyState[];
  authoredGraph: boolean;
  replayWarning: string;
}

export interface PendingWrite {
  hash: string;
  method: string;
  submittedAt: string;
  status: string;
}

