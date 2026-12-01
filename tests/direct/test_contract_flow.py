EVIDENCE = "cf37d2a7d28955ba6acafaea1ab55ce919745c98bbc5424a4142a331e581bdf2"
GRAPH = "stepfree-liverpool-street-graph-v1"
REPLAY = "2026-11-25T12:00:00Z"
CANDIDATES = (
    "MAIN_PASSENGER_LIFT",
    "P10_SERVICE_LIFT",
    "BROADGATE_PRET_LIFTS",
    "BROADGATE_KIEHLS_LIFTS",
)
NOTICE_START = """
<p>A full refurbishment of the passenger lift at London Liverpool Street begins on 22 November.
The main concourse, upper level and eastbound Tube platforms use this lift.
The lift will be unavailable until mid-February 2027.</p>
<h2>Alternative options at Liverpool Street</h2>
"""
NOTICE_ALTERNATIVES = """
<p>Step-free routes from the main concourse</p>
<ul><li>To exit the station &ndash; use the service lift at the back of platform 10
or the lifts next to Pret in Broadgate</li>
<li>To get to the Elizabeth line, follow signs.</li></ul>
<p>Step-free routes to the main concourse</p>
<ul><li>From the Elizabeth line and eastbound platforms &ndash; use the Broadgate exit
and then take the lifts next to Kiehl&rsquo;s.</li></ul>
<p>Step-free route from outside the station</p>
"""
NOTICE_END = "<h2>Passenger Assist</h2>"


def deploy(direct_deploy):
    return direct_deploy("contracts/stepfree.py")


def propose(contract, direct_vm, direct_alice, affected=None):
    direct_vm.sender = direct_alice
    affected = set(CANDIDATES if affected is None else affected)
    return contract.propose_interpretation(
        GRAPH,
        EVIDENCE,
        *(connection_id in affected for connection_id in CANDIDATES),
        "The notice affects every connection shown in this replay.",
    )


def challenge(contract, direct_vm, direct_bob, revision=1):
    direct_vm.sender = direct_bob
    return contract.challenge_interpretation(
        revision,
        GRAPH,
        EVIDENCE,
        "P10_SERVICE_LIFT",
        "notice#N_P10_ALTERNATIVE",
        "The notice names this service lift as an alternative route.",
    )


def mock_review(direct_vm, alternatives):
    # The site navigation must not hide the relevant article after the first 14k.
    page = "<nav>" + "Navigation link " * 1500 + "</nav>" + NOTICE_START + alternatives + NOTICE_END
    direct_vm.mock_web(r".*networkrailmediacentre\.co\.uk/news/.*", {"status": 200, "body": page})


def test_stale_graph_and_duplicate_proposals_are_rejected(direct_vm, direct_deploy, direct_alice):
    contract = deploy(direct_deploy)
    direct_vm.sender = direct_alice

    with direct_vm.expect_revert("stale graph or evidence version"):
        contract.propose_interpretation("old-graph", EVIDENCE, False, False, False, False, "Claim")

    propose(contract, direct_vm, direct_alice, ["MAIN_PASSENGER_LIFT"])
    with direct_vm.expect_revert("Duplicate proposal"):
        propose(contract, direct_vm, direct_alice, ["MAIN_PASSENGER_LIFT"])


def test_stale_duplicate_and_abandoned_challenges_are_handled(direct_vm, direct_deploy, direct_alice, direct_bob):
    contract = deploy(direct_deploy)
    propose(contract, direct_vm, direct_alice, ["MAIN_PASSENGER_LIFT", "P10_SERVICE_LIFT"])

    with direct_vm.expect_revert("Stale proposal revision"):
        challenge(contract, direct_vm, direct_bob, revision=0)
    with direct_vm.expect_revert("Challenge must cite a frozen notice passage"):
        direct_vm.sender = direct_bob
        contract.challenge_interpretation(1, GRAPH, EVIDENCE, "MAIN_PASSENGER_LIFT", "notice#N_P10_ALTERNATIVE", "Bad citation")

    challenge_id = challenge(contract, direct_vm, direct_bob)
    with direct_vm.expect_revert("Duplicate challenge"):
        challenge(contract, direct_vm, direct_bob)
    direct_vm.sender = direct_bob
    assert contract.abandon_challenge(1, challenge_id) == "CHALLENGE_ABANDONED"
    state = contract.get_case_state()
    assert state["status"] == "PROPOSED"
    assert state["challenge"]["status"] == "ABANDONED"
    with direct_vm.expect_revert("Duplicate challenge"):
        challenge(contract, direct_vm, direct_bob)


def test_ambiguous_notice_yields_unknown_route_and_out_of_window_is_rejected(direct_vm, direct_deploy, direct_alice, direct_bob):
    contract = deploy(direct_deploy)
    propose(contract, direct_vm, direct_alice, ["MAIN_PASSENGER_LIFT"])
    challenge(contract, direct_vm, direct_bob)
    mock_review(direct_vm, "<p>Use signs for alternatives. No connection is specified.</p>")
    direct_vm.sender = direct_alice
    contract.advance_adjudication(1, GRAPH, EVIDENCE)

    uncertain = contract.get_route("MAIN_CONCOURSE", "STATION_EXTERIOR", REPLAY, 2)
    outside = contract.get_route("MAIN_CONCOURSE", "STATION_EXTERIOR", "2026-11-26T00:00:00Z", 2)
    assert uncertain["status"] == "UNKNOWN"
    assert outside["status"] == "OUT_OF_WINDOW"


def test_final_journey_results_match_route_view_and_keep_comparison_path(direct_vm, direct_deploy, direct_alice, direct_bob):
    contract = deploy(direct_deploy)
    propose(contract, direct_vm, direct_alice)
    challenge(contract, direct_vm, direct_bob)
    mock_review(direct_vm, NOTICE_ALTERNATIVES)
    direct_vm.sender = direct_alice
    contract.advance_adjudication(1, GRAPH, EVIDENCE)
    state = contract.get_case_state()
    assert state["ruling"]["challengeStatus"] == "CORRECTION_SUPPORTED"
    assert state["ruling"]["affectedConnectionIds"] == ["MAIN_PASSENGER_LIFT"]
    journeys = {journey["id"]: journey for journey in state["journeys"]}

    reroute = journeys["PLATFORM_TO_MAIN_CONCOURSE"]["final"]
    reroute_view = contract.get_route("EB_CIRCLE_HC", "MAIN_CONCOURSE", REPLAY, 2)
    comparison = journeys["MAIN_CONCOURSE_TO_EXIT"]["final"]
    comparison_view = contract.get_route("MAIN_CONCOURSE", "STATION_EXTERIOR", REPLAY, 2)

    assert reroute["status"] == "SUPPORTED_PATH"
    assert reroute["node_ids"] == reroute_view["node_ids"]
    assert "MAIN_PASSENGER_LIFT" not in reroute["connection_ids"]
    assert comparison["status"] == "SUPPORTED_PATH"
    assert comparison["node_ids"] == comparison_view["node_ids"]
    assert "P10_SERVICE_LIFT" in comparison["connection_ids"]
