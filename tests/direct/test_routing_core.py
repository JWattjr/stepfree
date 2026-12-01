from tests.support.route_core import load_contract_module


contract = load_contract_module()


def edge(edge_id, origin, destination, *, direction="both", status="SUPPORTED", mode="STEP_FREE"):
    return (edge_id, origin, destination, edge_id, direction, status, mode, "TEST_PASSAGE", "")


def test_one_way_edges_do_not_reverse():
    edges = [edge("A_TO_B", "A", "B", direction="forward")]
    forward = contract.find_route_for_test(edges, "A", "B", [], [])
    reverse = contract.find_route_for_test(edges, "B", "A", [], [])

    assert forward["status"] == "SUPPORTED_PATH"
    assert forward["node_ids"] == ["A", "B"]
    assert reverse["status"] == "NO_STEP_FREE_PATH_IN_MODEL"


def test_stairs_are_never_used_for_a_step_free_path():
    edges = [edge("STAIR", "A", "B", mode="STAIRS")]

    route = contract.find_route_for_test(edges, "A", "B", [], [])

    assert route["status"] == "NO_STEP_FREE_PATH_IN_MODEL"


def test_disconnected_graph_returns_model_scoped_no_path():
    edges = [edge("A_TO_B", "A", "B")]

    route = contract.find_route_for_test(edges, "A", "C", [], [])

    assert route == {
        "status": "NO_STEP_FREE_PATH_IN_MODEL",
        "node_ids": [],
        "edge_ids": [],
        "connection_ids": [],
    }


def test_unknown_connection_is_not_reported_as_supported():
    edges = [edge("A_TO_B", "A", "B")]

    route = contract.find_route_for_test(edges, "A", "B", [], ["A_TO_B"])

    assert route["status"] == "UNKNOWN"
    assert route["connection_ids"] == ["A_TO_B"]


def test_supported_path_is_preferred_to_unknown_shortcut():
    edges = [
        edge("UNKNOWN_SHORTCUT", "A", "C", status="UNKNOWN"),
        edge("A_TO_B", "A", "B"),
        edge("B_TO_C", "B", "C"),
    ]

    route = contract.find_route_for_test(edges, "A", "C", [], [])

    assert route["status"] == "SUPPORTED_PATH"
    assert route["edge_ids"] == ["A_TO_B", "B_TO_C"]
