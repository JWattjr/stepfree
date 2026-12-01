# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
"""StepFree: adjudicate a fixed notice scope, then traverse a frozen station graph."""

from genlayer import *
import html
import json
import re


CASE_ID = "LST-LIFT-REFURB-2026"
NOTICE_URL = "https://www.networkrailmediacentre.co.uk/news/london-liverpool-street-lift-refurbishment-to-improve-reliability"
GRAPH_VERSION = "stepfree-liverpool-street-graph-v1"
EVIDENCE_VERSION = "cf37d2a7d28955ba6acafaea1ab55ce919745c98bbc5424a4142a331e581bdf2"
NOTICE_START = "2026-11-22"
NOTICE_END_LABEL = "mid-February 2027 (expected; exact date not stated)"
REPLAY_WINDOW_START = "2026-11-25T00:00:00Z"
REPLAY_WINDOW_END = "2026-11-26T00:00:00Z"
REPLAY_AT = "2026-11-25T12:00:00Z"

CANDIDATE_IDS = (
    "MAIN_PASSENGER_LIFT",
    "P10_SERVICE_LIFT",
    "BROADGATE_PRET_LIFTS",
    "BROADGATE_KIEHLS_LIFTS",
)

# edge_id, from, to, candidate connection, direction, evidence, mode, passage id, via node
FROZEN_EDGES = (
    ("MAIN_TO_UPPER", "MAIN_CONCOURSE", "UPPER_LEVEL", "MAIN_PASSENGER_LIFT", "both", "SUPPORTED", "STEP_FREE", "N_SCOPE", ""),
    ("MAIN_TO_EL", "MAIN_CONCOURSE", "EL_PLATFORMS", "MAIN_PASSENGER_LIFT", "both", "SUPPORTED", "STEP_FREE", "N_SCOPE", ""),
    ("MAIN_TO_EB_CIRCLE_HC", "MAIN_CONCOURSE", "EB_CIRCLE_HC", "MAIN_PASSENGER_LIFT", "both", "SUPPORTED", "STEP_FREE", "N_SCOPE", ""),
    ("MAIN_TO_EXTERIOR_P10", "MAIN_CONCOURSE", "STATION_EXTERIOR", "P10_SERVICE_LIFT", "both", "SUPPORTED", "STEP_FREE", "N_P10_ALTERNATIVE", "P10_SERVICE_LIFT"),
    ("MAIN_TO_EXTERIOR_PRET", "MAIN_CONCOURSE", "STATION_EXTERIOR", "BROADGATE_PRET_LIFTS", "forward", "SUPPORTED", "STEP_FREE", "N_PRET_ALTERNATIVE", "PRET_LIFTS"),
    ("EL_TO_BROADGATE_EXIT", "EL_PLATFORMS", "BROADGATE_EXIT", "BROADGATE_KIEHLS_LIFTS", "forward", "SUPPORTED", "STEP_FREE", "N_BROADGATE_RETURN", ""),
    ("EB_TO_BROADGATE_EXIT", "EB_CIRCLE_HC", "BROADGATE_EXIT", "BROADGATE_KIEHLS_LIFTS", "forward", "SUPPORTED", "STEP_FREE", "N_BROADGATE_RETURN", ""),
    ("BROADGATE_EXIT_TO_MAIN", "BROADGATE_EXIT", "MAIN_CONCOURSE", "BROADGATE_KIEHLS_LIFTS", "forward", "SUPPORTED", "STEP_FREE", "N_BROADGATE_RETURN", "KIEHLS_LIFTS"),
    ("EXTERIOR_TO_EL_PRET", "STATION_EXTERIOR", "EL_PLATFORMS", "BROADGATE_PRET_LIFTS", "forward", "SUPPORTED", "STEP_FREE", "N_BROADGATE_ENTRY", "PRET_LIFTS"),
    ("EXTERIOR_TO_EB_PRET", "STATION_EXTERIOR", "EB_CIRCLE_HC", "BROADGATE_PRET_LIFTS", "forward", "SUPPORTED", "STEP_FREE", "N_BROADGATE_ENTRY", "PRET_LIFTS"),
)

NODE_LABELS = (
    ("MAIN_CONCOURSE", "Mainline station main concourse"),
    ("UPPER_LEVEL", "Upper level"),
    ("EL_PLATFORMS", "Elizabeth line platforms"),
    ("EB_CIRCLE_HC", "Eastbound Circle / Hammersmith & City platforms"),
    ("STATION_EXTERIOR", "Station exit / outside"),
    ("BROADGATE_EXIT", "Broadgate exit"),
    ("P10_SERVICE_LIFT", "Service lift at the back of platform 10"),
    ("PRET_LIFTS", "Broadgate lifts beside Pret"),
    ("KIEHLS_LIFTS", "Broadgate lifts beside Kiehl’s"),
)

PASSAGE_BY_CONNECTION = (
    ("MAIN_PASSENGER_LIFT", ("N_OUTAGE", "N_SCOPE")),
    ("P10_SERVICE_LIFT", ("N_P10_ALTERNATIVE", "N_P10_ENTRY")),
    ("BROADGATE_PRET_LIFTS", ("N_PRET_ALTERNATIVE", "N_BROADGATE_ENTRY")),
    ("BROADGATE_KIEHLS_LIFTS", ("N_BROADGATE_RETURN",)),
)


def _contains(items, value):
    for item in items:
        if item == value:
            return True
    return False


def _path_search(edges, origin, destination, impacted_ids, unknown_ids, allow_unknown):
    if origin == destination:
        return {"status": "SUPPORTED_PATH", "node_ids": [origin], "edge_ids": [], "connection_ids": []}

    queue = [origin]
    visited = [origin]
    previous_node = {}
    previous_edge = {}
    previous_connection = {}
    previous_via = {}

    while queue:
        current = queue.pop(0)
        for edge in edges:
            edge_id = edge[0]
            edge_from = edge[1]
            edge_to = edge[2]
            connection_id = edge[3]
            direction = edge[4]
            evidence_status = edge[5]
            mode = edge[6]
            via_node = edge[8]

            if _contains(impacted_ids, connection_id):
                continue
            if mode == "STAIRS":
                continue
            if evidence_status != "SUPPORTED":
                if not allow_unknown or evidence_status != "UNKNOWN":
                    continue
            if _contains(unknown_ids, connection_id) and not allow_unknown:
                continue

            next_node = ""
            if edge_from == current:
                next_node = edge_to
            elif direction == "both" and edge_to == current:
                next_node = edge_from
            if not next_node or _contains(visited, next_node):
                continue

            visited.append(next_node)
            previous_node[next_node] = current
            previous_edge[next_node] = edge_id
            previous_connection[next_node] = connection_id
            previous_via[next_node] = via_node
            if next_node == destination:
                queue = []
                break
            queue.append(next_node)

    if not _contains(visited, destination):
        return None

    reverse_nodes = [destination]
    reverse_edges = []
    reverse_connections = []
    cursor = destination
    while cursor != origin:
        reverse_edges.append(previous_edge[cursor])
        reverse_connections.append(previous_connection[cursor])
        via = previous_via[cursor]
        if via:
            reverse_nodes.append(via)
        cursor = previous_node[cursor]
        reverse_nodes.append(cursor)

    reverse_nodes.reverse()
    reverse_edges.reverse()
    reverse_connections.reverse()
    path_status = "UNKNOWN" if allow_unknown else "SUPPORTED_PATH"
    return {
        "status": path_status,
        "node_ids": reverse_nodes,
        "edge_ids": reverse_edges,
        "connection_ids": reverse_connections,
    }


def find_route_for_test(edges, origin, destination, impacted_ids, unknown_ids):
    """Pure path helper so edge direction and stairs can be tested independently."""
    route = _path_search(edges, origin, destination, impacted_ids, unknown_ids, False)
    if route is not None:
        return route
    route = _path_search(edges, origin, destination, impacted_ids, unknown_ids, True)
    if route is not None:
        return route
    return {"status": "NO_STEP_FREE_PATH_IN_MODEL", "node_ids": [], "edge_ids": [], "connection_ids": []}


def _candidate_reference_allowed(connection_id, passage_id):
    for entry in PASSAGE_BY_CONNECTION:
        if entry[0] == connection_id and _contains(entry[1], passage_id):
            return True
    return False


def _challenge_reference_allowed(connection_id, evidence_reference):
    prefix = "notice#"
    if not evidence_reference.startswith(prefix):
        return False
    return _candidate_reference_allowed(connection_id, evidence_reference[len(prefix):])


def _article_section(text, start, end):
    first = text.find(start)
    if first < 0:
        return ""
    last = text.find(end, first + len(start))
    if last < 0:
        return ""
    return text[first:last]


def _review_notice(page):
    """Read the frozen notice sections and classify only documented connections."""
    visible = re.sub(r"(?is)<(script|style)\b[^>]*>.*?</\1\s*>", " ", page)
    visible = html.unescape(re.sub(r"<[^>]*>", " ", visible))
    text = " ".join(visible.lower().replace("’", "'").split())
    article = _article_section(text, "a full refurbishment of the passenger lift", "passenger assist")
    if not article or any(marker not in article for marker in ("london liverpool street", "22 november", "mid-february 2027")):
        raise gl.vm.UserError("[EXTERNAL] Dated Liverpool Street notice body could not be verified")

    scope = _article_section(article, "a full refurbishment", "alternative options at liverpool street")
    outbound = _article_section(article, "step-free routes from the main concourse", "step-free routes to the main concourse")
    inbound = _article_section(article, "step-free routes to the main concourse", "step-free route from outside the station")
    exit_route = _article_section(outbound, "to exit the station", "to get to the elizabeth line")
    platform_start = inbound.find("from the elizabeth line and eastbound")
    platform_return = inbound[platform_start:] if platform_start >= 0 else ""
    main_unavailable = (
        "main concourse" in scope and "upper level" in scope and
        "eastbound tube platforms" in scope and "lift will be unavailable" in scope
    )
    p10_alternative = bool(re.search(r"^to exit the station\s*[–—:\-]\s*use the service lift at the back of platform 10\b", exit_route))
    pret_alternative = p10_alternative and "or the lifts next to pret" in exit_route and "broadgate" in exit_route
    kiehls_alternative = (
        bool(re.search(r"\s[–—:\-]\s*use the broadgate exit and then take the lifts next to kiehl's\b", platform_return))
    )
    checks = (
        ("N_OUTAGE", "SUPPORTED_IMPACT", main_unavailable),
        ("N_P10_ALTERNATIVE", "CONTRADICTED_IMPACT", p10_alternative),
        ("N_PRET_ALTERNATIVE", "CONTRADICTED_IMPACT", pret_alternative),
        ("N_BROADGATE_RETURN", "CONTRADICTED_IMPACT", kiehls_alternative),
    )
    return {
        "results": [
            {
                "connection_id": connection_id,
                "status": status if supported else "INSUFFICIENT_EVIDENCE",
                "passage_id": passage_id,
            }
            for connection_id, (passage_id, status, supported) in zip(CANDIDATE_IDS, checks)
        ]
    }


class StepFreeReplay(gl.Contract):
    graph_version: str
    evidence_version: str
    status: str
    proposal_revision: u256
    proposal_json: str
    proposal_actor: Address
    challenge_json: str
    challenge_actor: Address
    challenge_keys: TreeMap[str, str]
    ruling_revision: u256
    ruling_json: str
    history: DynArray[str]

    def __init__(self):
        self.graph_version = GRAPH_VERSION
        self.evidence_version = EVIDENCE_VERSION
        self.status = "EMPTY"
        self.proposal_revision = 0
        self.proposal_json = ""
        self.proposal_actor = gl.message.sender_address
        self.challenge_json = ""
        self.challenge_actor = gl.message.sender_address
        self.ruling_revision = 0
        self.ruling_json = ""

    @gl.public.write
    def propose_interpretation(
        self,
        graph_version: str,
        evidence_version: str,
        affects_main_passenger_lift: bool,
        affects_p10_service_lift: bool,
        affects_broadgate_pret_lifts: bool,
        affects_broadgate_kiehls_lifts: bool,
        claim: str,
    ) -> str:
        if graph_version != self.graph_version or evidence_version != self.evidence_version:
            raise gl.vm.UserError("[EXPECTED] Proposal is bound to a stale graph or evidence version")
        if not claim.strip() or len(claim) > 280:
            raise gl.vm.UserError("[EXPECTED] Proposal claim must contain 1 to 280 characters")
        if self.status == "CHALLENGED":
            raise gl.vm.UserError("[EXPECTED] Resolve or abandon the open challenge first")

        affected = []
        if affects_main_passenger_lift:
            affected.append("MAIN_PASSENGER_LIFT")
        if affects_p10_service_lift:
            affected.append("P10_SERVICE_LIFT")
        if affects_broadgate_pret_lifts:
            affected.append("BROADGATE_PRET_LIFTS")
        if affects_broadgate_kiehls_lifts:
            affected.append("BROADGATE_KIEHLS_LIFTS")

        if self.proposal_json:
            prior = json.loads(self.proposal_json)
            if prior.get("affectedConnectionIds") == affected and prior.get("claim") == claim:
                raise gl.vm.UserError("[EXPECTED] Duplicate proposal")

        self.proposal_revision += 1
        proposal = {
            "revision": self.proposal_revision,
            "kind": "contributor_proposal",
            "status": "UNVERIFIED",
            "graphVersion": self.graph_version,
            "evidenceVersion": self.evidence_version,
            "affectedConnectionIds": affected,
            "claim": claim,
            "proposer": str(gl.message.sender_address),
        }
        self.proposal_json = json.dumps(proposal, sort_keys=True)
        self.proposal_actor = gl.message.sender_address
        self.challenge_json = ""
        self.ruling_json = ""
        self.status = "PROPOSED"
        self.history.append(self.proposal_json)
        return "proposal-revision-" + str(self.proposal_revision)

    @gl.public.write
    def challenge_interpretation(
        self,
        expected_revision: u256,
        graph_version: str,
        evidence_version: str,
        connection_id: str,
        evidence_reference: str,
        claim: str,
    ) -> str:
        if not self.proposal_json:
            raise gl.vm.UserError("[EXPECTED] No challengeable proposal is open")
        if expected_revision != self.proposal_revision:
            raise gl.vm.UserError("[EXPECTED] Stale proposal revision")
        if graph_version != self.graph_version or evidence_version != self.evidence_version:
            raise gl.vm.UserError("[EXPECTED] Challenge is bound to a stale graph or evidence version")
        if not claim.strip() or len(claim) > 280:
            raise gl.vm.UserError("[EXPECTED] Challenge claim must contain 1 to 280 characters")
        if not _contains(CANDIDATE_IDS, connection_id):
            raise gl.vm.UserError("[EXPECTED] Challenge must name a frozen candidate connection")
        if not _challenge_reference_allowed(connection_id, evidence_reference):
            raise gl.vm.UserError("[EXPECTED] Challenge must cite a frozen notice passage")

        duplicate_key = str(expected_revision) + ":" + connection_id
        if self.challenge_keys.get(duplicate_key, ""):
            raise gl.vm.UserError("[EXPECTED] Duplicate challenge for this connection and revision")
        if self.status != "PROPOSED":
            raise gl.vm.UserError("[EXPECTED] No challengeable proposal is open")

        challenge_id = "challenge-" + str(expected_revision) + "-" + connection_id
        challenge = {
            "id": challenge_id,
            "targetRevision": expected_revision,
            "status": "PENDING",
            "connectionId": connection_id,
            "evidenceReference": evidence_reference,
            "claim": claim,
            "challenger": str(gl.message.sender_address),
        }
        self.challenge_json = json.dumps(challenge, sort_keys=True)
        self.challenge_actor = gl.message.sender_address
        self.challenge_keys[duplicate_key] = "PENDING"
        self.status = "CHALLENGED"
        self.history.append(self.challenge_json)
        return challenge_id

    @gl.public.write
    def abandon_challenge(self, expected_revision: u256, challenge_id: str) -> str:
        if self.status != "CHALLENGED" or not self.challenge_json:
            raise gl.vm.UserError("[EXPECTED] No pending challenge")
        challenge = json.loads(self.challenge_json)
        if expected_revision != self.proposal_revision or challenge.get("targetRevision") != expected_revision:
            raise gl.vm.UserError("[EXPECTED] Stale challenge revision")
        if challenge.get("id") != challenge_id:
            raise gl.vm.UserError("[EXPECTED] Challenge id does not match")
        if gl.message.sender_address != self.challenge_actor:
            raise gl.vm.UserError("[EXPECTED] Only the challenger may abandon this challenge")
        challenge["status"] = "ABANDONED"
        self.challenge_json = json.dumps(challenge, sort_keys=True)
        duplicate_key = str(expected_revision) + ":" + challenge["connectionId"]
        self.challenge_keys[duplicate_key] = "ABANDONED"
        self.status = "PROPOSED"
        self.history.append(self.challenge_json)
        return "CHALLENGE_ABANDONED"

    @gl.public.write
    def advance_adjudication(
        self,
        expected_revision: u256,
        graph_version: str,
        evidence_version: str,
    ) -> str:
        if self.status != "CHALLENGED" or not self.proposal_json or not self.challenge_json:
            raise gl.vm.UserError("[EXPECTED] A challenged proposal is required before adjudication")
        if expected_revision != self.proposal_revision:
            raise gl.vm.UserError("[EXPECTED] Stale proposal revision")
        if graph_version != self.graph_version or evidence_version != self.evidence_version:
            raise gl.vm.UserError("[EXPECTED] Adjudication is bound to a stale graph or evidence version")

        challenge = json.loads(self.challenge_json)
        if challenge.get("targetRevision") != expected_revision or challenge.get("status") != "PENDING":
            raise gl.vm.UserError("[EXPECTED] Challenge is stale or abandoned")

        def leader_fn():
            response = gl.nondet.web.get(NOTICE_URL)
            if response.status != 200:
                raise gl.vm.UserError("[EXTERNAL] Official notice request failed: " + str(response.status))
            return _review_notice(response.body.decode("utf-8"))

        judgment = gl.eq_principle.strict_eq(leader_fn)
        results = judgment["results"]
        affected = []
        unknown = []
        for row in results:
            if row["status"] == "SUPPORTED_IMPACT":
                affected.append(row["connection_id"])
            elif row["status"] == "INSUFFICIENT_EVIDENCE":
                unknown.append(row["connection_id"])

        challenged_status = "INSUFFICIENT_EVIDENCE"
        for row in results:
            if row["connection_id"] == challenge["connectionId"]:
                if row["status"] == "CONTRADICTED_IMPACT":
                    challenged_status = "CORRECTION_SUPPORTED"
                elif row["status"] == "SUPPORTED_IMPACT":
                    challenged_status = "CORRECTION_REJECTED"
                break

        self.ruling_revision = self.proposal_revision + 1
        ruling = {
            "revision": self.ruling_revision,
            "status": "FINALIZED",
            "supersedesProposalRevision": self.proposal_revision,
            "challengeId": challenge["id"],
            "challengeStatus": challenged_status,
            "challengedConnectionId": challenge["connectionId"],
            "candidateResults": results,
            "affectedConnectionIds": affected,
            "unknownConnectionIds": unknown,
            "graphVersion": self.graph_version,
            "evidenceVersion": self.evidence_version,
            "noticeStart": NOTICE_START,
            "noticeExpectedEnd": NOTICE_END_LABEL,
            "replayWindowStart": REPLAY_WINDOW_START,
            "replayWindowEnd": REPLAY_WINDOW_END,
            "replayAt": REPLAY_AT,
            "noticeUrl": NOTICE_URL,
        }
        self.ruling_json = json.dumps(ruling, sort_keys=True)
        challenge["status"] = "ADJUDICATED"
        challenge["result"] = challenged_status
        self.challenge_json = json.dumps(challenge, sort_keys=True)
        duplicate_key = str(expected_revision) + ":" + challenge["connectionId"]
        self.challenge_keys[duplicate_key] = "ADJUDICATED"
        self.status = "FINALIZED"
        self.history.append(self.ruling_json)
        return "ruling-revision-" + str(self.ruling_revision)

    @gl.public.view
    def get_case_state(self) -> dict:
        proposal = json.loads(self.proposal_json) if self.proposal_json else {}
        challenge = json.loads(self.challenge_json) if self.challenge_json else {}
        ruling = json.loads(self.ruling_json) if self.ruling_json else {}

        proposed_impacts = proposal.get("affectedConnectionIds", [])
        ruling_impacts = ruling.get("affectedConnectionIds", [])
        ruling_unknown = ruling.get("unknownConnectionIds", [])
        final_known = self.status == "FINALIZED" and bool(ruling)

        journeys = [
            {
                "id": "PLATFORM_TO_MAIN_CONCOURSE",
                "label": "Eastbound Circle / Hammersmith & City → main concourse",
                "origin": "EB_CIRCLE_HC",
                "destination": "MAIN_CONCOURSE",
                "baseline": find_route_for_test(FROZEN_EDGES, "EB_CIRCLE_HC", "MAIN_CONCOURSE", [], []),
                "proposal": find_route_for_test(FROZEN_EDGES, "EB_CIRCLE_HC", "MAIN_CONCOURSE", proposed_impacts, []),
                "final": find_route_for_test(FROZEN_EDGES, "EB_CIRCLE_HC", "MAIN_CONCOURSE", ruling_impacts, ruling_unknown) if final_known else {"status": "PENDING", "node_ids": [], "edge_ids": [], "connection_ids": []},
                "comparison": False,
            },
            {
                "id": "MAIN_CONCOURSE_TO_EXIT",
                "label": "Main concourse → station exit",
                "origin": "MAIN_CONCOURSE",
                "destination": "STATION_EXTERIOR",
                "baseline": find_route_for_test(FROZEN_EDGES, "MAIN_CONCOURSE", "STATION_EXTERIOR", [], []),
                "proposal": find_route_for_test(FROZEN_EDGES, "MAIN_CONCOURSE", "STATION_EXTERIOR", proposed_impacts, []),
                "final": find_route_for_test(FROZEN_EDGES, "MAIN_CONCOURSE", "STATION_EXTERIOR", ruling_impacts, ruling_unknown) if final_known else {"status": "PENDING", "node_ids": [], "edge_ids": [], "connection_ids": []},
                "comparison": True,
            },
        ]

        nodes = []
        for item in NODE_LABELS:
            nodes.append({"id": item[0], "label": item[1]})
        edges = []
        for item in FROZEN_EDGES:
            edges.append({
                "id": item[0],
                "from": item[1],
                "to": item[2],
                "connectionId": item[3],
                "directionality": item[4],
                "baselineEvidence": item[5],
                "mode": item[6],
                "sourcePassageId": item[7],
                "via": item[8],
            })

        return {
            "caseId": CASE_ID,
            "status": self.status,
            "network": "studionet",
            "graphVersion": self.graph_version,
            "evidenceVersion": self.evidence_version,
            "noticeUrl": NOTICE_URL,
            "noticeStart": NOTICE_START,
            "noticeExpectedEnd": NOTICE_END_LABEL,
            "replayAt": REPLAY_AT,
            "replayWindowStart": REPLAY_WINDOW_START,
            "replayWindowEnd": REPLAY_WINDOW_END,
            "proposalRevision": self.proposal_revision,
            "proposal": proposal,
            "challenge": challenge,
            "rulingRevision": self.ruling_revision,
            "ruling": ruling,
            "history": list(self.history),
            "nodes": nodes,
            "edges": edges,
            "journeys": journeys,
            "authoredGraph": True,
            "replayWarning": "Historical record review only. This is not live navigation and does not establish current station conditions or guarantee safe or accessible travel.",
        }

    @gl.public.view
    def get_route(self, origin: str, destination: str, replay_at: str, revision: u256) -> dict:
        if replay_at < REPLAY_WINDOW_START or replay_at >= REPLAY_WINDOW_END:
            return {"status": "OUT_OF_WINDOW", "node_ids": [], "edge_ids": [], "connection_ids": []}

        impacted = []
        unknown = []
        scope = "BASELINE"
        if revision == 0:
            pass
        elif revision == self.proposal_revision and self.proposal_json:
            proposal = json.loads(self.proposal_json)
            impacted = proposal.get("affectedConnectionIds", [])
            scope = "UNVERIFIED_PROPOSAL"
        elif revision == self.ruling_revision and self.ruling_json:
            ruling = json.loads(self.ruling_json)
            impacted = ruling.get("affectedConnectionIds", [])
            unknown = ruling.get("unknownConnectionIds", [])
            scope = "FINALIZED_RULING"
        else:
            return {"status": "REVISION_NOT_FOUND", "node_ids": [], "edge_ids": [], "connection_ids": []}

        route = find_route_for_test(FROZEN_EDGES, origin, destination, impacted, unknown)
        route["scope"] = scope
        route["revision"] = revision
        route["replayAt"] = replay_at
        route["graphVersion"] = self.graph_version
        return route
