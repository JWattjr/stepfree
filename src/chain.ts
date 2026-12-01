import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type { CaseState, PendingWrite } from "./types";

export const CONTRACT_ADDRESS = (import.meta.env.VITE_CONTRACT_ADDRESS ?? "").trim();
export const READ_ONLY = import.meta.env.VITE_READ_ONLY === "1";
export const CHAIN_ID = 61999;
export const EXPLORER = "https://explorer-studio.genlayer.com";
export const EXPLORER_CONTRACT = CONTRACT_ADDRESS
  ? `${EXPLORER}/address/${CONTRACT_ADDRESS}`
  : "";

export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
};

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export const readClient = createClient({ chain: studionet });

export async function readCaseState(): Promise<CaseState> {
  if (!CONTRACT_ADDRESS) throw new Error("No StepFree contract address is configured.");
  const result = await readClient.readContract({
    address: CONTRACT_ADDRESS as `0x${string}`,
    functionName: "get_case_state",
    args: [],
    jsonSafeReturn: true,
  });
  return result as unknown as CaseState;
}

export async function connectWallet() {
  const provider = window.ethereum;
  if (!provider) throw new Error("No browser wallet was found. Open this page in a wallet-enabled browser.");
  const accounts = await provider.request({ method: "eth_requestAccounts" }) as string[];
  const address = accounts?.[0];
  if (!address) throw new Error("The wallet did not return an account.");
  const client = createClient({
    chain: studionet,
    account: address as `0x${string}`,
    provider,
  });
  await client.connect("studionet");
  return { address, client };
}

export type StepFreeWriteMethod =
  | "propose_interpretation"
  | "challenge_interpretation"
  | "abandon_challenge"
  | "advance_adjudication";

export async function submitWrite(
  client: ReturnType<typeof createClient>,
  method: StepFreeWriteMethod,
  args: (string | number | boolean)[],
): Promise<PendingWrite> {
  if (READ_ONLY) throw new Error("This preview is read only.");
  if (!CONTRACT_ADDRESS) throw new Error("No StepFree contract address is configured.");
  const call = {
    address: CONTRACT_ADDRESS as `0x${string}`,
    functionName: method,
    args,
    value: 0n,
  };
  const { distribution, feeValue, messageAllocations } = await client.estimateTransactionFeesForWrite(call);
  if (feeValue > 1_000_000_000_000_000_000n) {
    throw new Error("The fee deposit exceeds 1 StudioNet GEN.");
  }
  const hash = await client.writeContract({
    ...call,
    fees: { distribution, feeValue, messageAllocations },
  });
  const pending: PendingWrite = {
    hash: String(hash),
    method,
    submittedAt: new Date().toISOString(),
    status: "SUBMITTED",
  };
  localStorage.setItem("stepfree.pending-write", JSON.stringify(pending));
  return pending;
}

export async function readTransaction(hash: string) {
  if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw new Error("Invalid transaction hash.");
  return readClient.getTransaction({ hash: hash as Parameters<typeof readClient.getTransaction>[0]["hash"] });
}

export function transactionUrl(hash: string) {
  return `${EXPLORER}/tx/${hash}`;
}

