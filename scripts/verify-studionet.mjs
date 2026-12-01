import assert from "node:assert/strict";
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const [address, mode] = process.argv.slice(2);
assert.match(address ?? "", /^0x[0-9a-f]{40}$/i, "Pass a StudioNet contract address.");
assert.ok(!mode || mode === "--require-final", "Expected --require-final or no option.");

const client = createClient({ chain: studionet });
const read = (functionName, args = []) =>
  client.readContract({ address, functionName, args, jsonSafeReturn: true });

const state = await read("get_case_state");
assert.equal(state.caseId, "LST-LIFT-REFURB-2026");
assert.equal(state.evidenceVersion, "cf37d2a7d28955ba6acafaea1ab55ce919745c98bbc5424a4142a331e581bdf2");
assert.equal(state.graphVersion, "stepfree-liverpool-street-graph-v1");
assert.equal(state.nodes.length, 9);
assert.equal(state.edges.length, 10);
assert.equal(state.proposalRevision, 1);
assert.equal(state.challenge.targetRevision, 1);
assert.equal(state.challenge.connectionId, "P10_SERVICE_LIFT");
assert.equal(state.challenge.evidenceReference, "notice#N_P10_ALTERNATIVE");
const finalized = state.status === "FINALIZED";
if (mode === "--require-final") assert.ok(finalized, "The contract has no finalized ruling.");

for (const journey of state.journeys) {
  const revision = finalized ? state.rulingRevision : 0;
  const route = await read("get_route", [journey.origin, journey.destination, state.replayAt, revision]);
  const expected = finalized ? journey.final : journey.baseline;
  for (const key of ["status", "node_ids", "edge_ids", "connection_ids"]) {
    assert.deepEqual(route[key], expected[key], `${journey.id} ${key}`);
  }
  if (!finalized) assert.equal(journey.final.status, "PENDING");
}

const [affected, comparison] = state.journeys;
const outOfWindow = await read("get_route", [affected.origin, affected.destination, state.replayWindowEnd, 0]);
assert.equal(outOfWindow.status, "OUT_OF_WINDOW");
if (finalized) {
  assert.equal(state.rulingRevision, 2);
  assert.equal(state.ruling.challengeStatus, "CORRECTION_SUPPORTED");
  assert.deepEqual(state.ruling.affectedConnectionIds, ["MAIN_PASSENGER_LIFT"]);
  assert.equal(affected.final.status, "SUPPORTED_PATH");
  assert.ok(affected.final.connection_ids.includes("BROADGATE_KIEHLS_LIFTS"));
  assert.ok(!affected.final.connection_ids.includes("MAIN_PASSENGER_LIFT"));
  assert.equal(comparison.final.status, "SUPPORTED_PATH");
  assert.ok(comparison.final.connection_ids.includes("P10_SERVICE_LIFT"));
}
console.log(JSON.stringify({
  address,
  status: state.status,
  proposalRevision: state.proposalRevision,
  rulingRevision: state.rulingRevision,
  challenge: state.challenge,
  ruling: state.ruling,
  journeys: state.journeys,
}, null, 2));
