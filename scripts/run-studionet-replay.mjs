import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { createAccount, createClient, isSuccessful } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

if (process.argv[2] !== "--submit") {
  throw new Error("Pass --submit to deploy and run the StepFree case on StudioNet.");
}

const atRoot = (file) => new URL(`../${file}`, import.meta.url);
const journal = atRoot("evidence/studionet-replay.jsonl");
const source = readFileSync(atRoot("contracts/stepfree.py"));
const sourceSha256 = createHash("sha256").update(source).digest("hex");
const record = JSON.parse(readFileSync(atRoot("evidence/case.v1.json"), "utf8"));
const proposer = createAccount();
const challenger = createAccount();
const client = createClient({ chain: studionet });
const feeCap = 1_000_000_000_000_000_000n;
const network = await client.request({ method: "eth_chainId" });
assert.equal(Number(network), 61999);

// Refuse a second run against an existing journal. Resolve any uncertain
// submission by checking its sender, nonce and the Explorer before taking action.
writeFileSync(journal, "", { flag: "wx" });
function save(event) {
  const row = { ...event, utc: new Date().toISOString() };
  const line = JSON.stringify(row, (_, value) => typeof value === "bigint" ? value.toString() : value);
  appendFileSync(journal, line + "\n", { flush: true });
  console.log(line);
}
save({ stage: "start", chainId: 61999, sourceSha256, proposer: proposer.address, challenger: challenger.address });

for (const account of [proposer, challenger]) {
  await client.request({ method: "sim_fundAccount", params: [account.address, 10] });
  const balance = BigInt(await client.request({ method: "eth_getBalance", params: [account.address, "latest"] }));
  save({ stage: "faucet", address: account.address, balance });
  assert.ok(balance > 0n, "The StudioNet faucet did not fund the dedicated wallet.");
}

function verifyReceipt(stage, hash, receipt) {
  save({
    stage, hash,
    status: receipt.statusName ?? receipt.status,
    lifecycle: receipt.lifecycle,
    execution: receipt.txExecutionResultName,
    result: receipt.resultName,
  });
  assert.ok(
    isSuccessful(receipt) && (!receipt.lifecycle || receipt.lifecycle.outcome !== "undetermined"),
    `${stage} did not produce a successful execution. Inspect ${hash} before taking further action.`,
  );
  return receipt;
}

async function submit(stage, account, action) {
  const nonce = await client.getCurrentNonce({ address: account.address });
  save({ stage, state: "before-submit", address: account.address, nonce });
  const hash = await action();
  save({ stage, state: "submitted", hash });
  const receipt = await client.waitForTransactionReceipt({
    hash, waitUntil: "decided", fullTransaction: true, interval: 5000, retries: 100,
  });
  return { hash, receipt: verifyReceipt(stage, hash, receipt) };
}

function cappedFees({ distribution, feeValue, messageAllocations }) {
  assert.ok(feeValue <= feeCap, "Estimated deposit exceeds 1 StudioNet GEN.");
  return { distribution, feeValue, messageAllocations };
}

const deployFees = cappedFees(await client.estimateTransactionFees());
const deployed = await submit("deploy", proposer, () =>
  client.deployContract({ account: proposer, code: source, fees: deployFees }));
const address = deployed.receipt.data?.contract_address ??
  deployed.receipt.txDataDecoded?.contractAddress ??
  deployed.receipt.to_address;
assert.match(address ?? "", /^0x[0-9a-f]{40}$/i, "Deployment receipt has no contract address.");
save({ stage: "contract", address, explorer: `https://explorer-studio.genlayer.com/address/${address}` });

const { graphVersion, evidenceVersion, seededChallenge } = record;
const proposal = record.seededProposal;
async function write(account, functionName, args) {
  const call = { account, address, functionName, args };
  const fees = cappedFees(await client.estimateTransactionFeesForWrite(call));
  return submit(functionName, account, () => client.writeContract({ ...call, fees }));
}

await write(proposer, "propose_interpretation", [
  graphVersion, evidenceVersion, true, true, true, true, proposal.claim,
]);
await write(challenger, "challenge_interpretation", [
  seededChallenge.targetRevision, graphVersion, evidenceVersion,
  seededChallenge.connectionId, seededChallenge.evidenceReference, seededChallenge.claim,
]);
const adjudication = await write(proposer, "advance_adjudication", [1, graphVersion, evidenceVersion]);
const finalReceipt = await client.waitForTransactionReceipt({
  hash: adjudication.hash, waitUntil: "finalized", fullTransaction: true, interval: 5000, retries: 100,
});
verifyReceipt("adjudication-finalized", adjudication.hash, finalReceipt);
