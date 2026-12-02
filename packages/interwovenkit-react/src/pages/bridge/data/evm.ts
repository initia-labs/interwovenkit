import type { BrowserProvider } from "ethers"
import { path } from "ramda"
import { TimeoutError, withTimeout } from "@/lib/promise"
import type { RouterChainJson } from "./chains"

export async function switchEthereumChain(provider: BrowserProvider, chain: RouterChainJson) {
  const { chain_type, chain_id, chain_name, evm_fee_asset, rpc } = chain

  if (chain_type !== "evm") {
    throw new Error(`Chain is not an EVM chain: ${chain_name}`)
  }

  try {
    await provider.send("wallet_switchEthereumChain", [
      { chainId: `0x${Number(chain_id).toString(16)}` },
    ])
  } catch (error) {
    if (path(["error", "code"], error) !== 4902) {
      throw error
    }

    if (!evm_fee_asset) {
      throw new Error(`Fee asset is not defined for chain: ${chain_name}`)
    }

    await provider.send("wallet_addEthereumChain", [
      {
        chainId: `0x${Number(chain_id).toString(16)}`,
        chainName: chain_name,
        nativeCurrency: evm_fee_asset,
        rpcUrls: [rpc],
      },
    ])

    await provider.send("wallet_switchEthereumChain", [
      { chainId: `0x${Number(chain_id).toString(16)}` },
    ])
  }
}

interface WaitForEvmConfirmationOptions {
  timeoutMs: number
  timeoutMessage: string
  pollMs?: number
}

/**
 * Resolves once a receipt arrives that does not report a revert, and rejects on a revert or with
 * `TimeoutError` at the deadline. A failed read is only "not yet": the wallet's own RPC answers
 * these, and its outage says nothing about a transaction that was already broadcast. A receipt
 * without a status counts as confirmed: it is final on chains that never report one, so polling
 * again could only end in a timeout for a mined transaction.
 */
export function waitForEvmConfirmation(
  getReceipt: () => Promise<{ status: number | null } | null>,
  { timeoutMs, timeoutMessage, pollMs = 2_000 }: WaitForEvmConfirmationOptions,
): Promise<void> {
  const deadline = Date.now() + timeoutMs
  const poll = async () => {
    while (Date.now() < deadline) {
      const receipt = await getReceipt().catch(() => null)
      if (receipt?.status === 0) throw new Error("Transaction reverted")
      if (receipt) return
      await new Promise((resolve) => setTimeout(resolve, pollMs))
    }
    throw new TimeoutError(timeoutMessage)
  }
  // The loop's deadline check only stops further polling. The race is what enforces the deadline
  // while a read is still pending, since a wallet RPC can hang instead of failing.
  return withTimeout(poll(), timeoutMs, timeoutMessage)
}
