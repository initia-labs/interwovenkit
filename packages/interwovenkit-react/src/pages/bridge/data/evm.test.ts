import { TimeoutError } from "@/lib/promise"
import { waitForEvmConfirmation } from "./evm"

const OPTIONS = { timeoutMs: 30_000, timeoutMessage: "Not confirmed in time", pollMs: 2_000 }

describe("waitForEvmConfirmation", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("resolves once the receipt reports success", async () => {
    const getReceipt = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ status: 1 })

    const wait = waitForEvmConfirmation(getReceipt, OPTIONS)
    await vi.advanceTimersByTimeAsync(2_000)

    await expect(wait).resolves.toBeUndefined()
    expect(getReceipt).toHaveBeenCalledTimes(2)
  })

  it("keeps polling when the wallet's RPC fails a receipt read", async () => {
    const getReceipt = vi
      .fn()
      .mockRejectedValueOnce(new Error("[Errno Expecting value] invalid project id\n: 0"))
      .mockResolvedValueOnce({ status: 1 })

    const wait = waitForEvmConfirmation(getReceipt, OPTIONS)
    await vi.advanceTimersByTimeAsync(2_000)

    await expect(wait).resolves.toBeUndefined()
  })

  it("resolves on a receipt that carries no status", async () => {
    const getReceipt = vi.fn().mockResolvedValue({ status: null })

    await expect(waitForEvmConfirmation(getReceipt, OPTIONS)).resolves.toBeUndefined()
    expect(getReceipt).toHaveBeenCalledTimes(1)
  })

  it("rejects when the transaction reverted", async () => {
    const getReceipt = vi.fn().mockResolvedValue({ status: 0 })

    await expect(waitForEvmConfirmation(getReceipt, OPTIONS)).rejects.toThrow(
      "Transaction reverted",
    )
  })

  it("rejects with TimeoutError when no receipt arrives before the deadline", async () => {
    const getReceipt = vi.fn().mockResolvedValue(null)

    const wait = waitForEvmConfirmation(getReceipt, OPTIONS)
    const assertion = expect(wait).rejects.toEqual(new TimeoutError("Not confirmed in time"))
    await vi.advanceTimersByTimeAsync(30_000)

    await assertion
    await expect(wait).rejects.toBeInstanceOf(TimeoutError)
  })

  it("rejects with TimeoutError when a receipt read never settles", async () => {
    const getReceipt = vi.fn().mockReturnValue(new Promise(() => {}))

    const wait = waitForEvmConfirmation(getReceipt, OPTIONS)
    const assertion = expect(wait).rejects.toEqual(new TimeoutError("Not confirmed in time"))
    await vi.advanceTimersByTimeAsync(30_000)

    await assertion
    expect(getReceipt).toHaveBeenCalledTimes(1)
  })

  it("rejects with TimeoutError when every read fails until the deadline", async () => {
    const getReceipt = vi.fn().mockRejectedValue(new Error("rpc down"))

    const wait = waitForEvmConfirmation(getReceipt, OPTIONS)
    const assertion = expect(wait).rejects.toBeInstanceOf(TimeoutError)
    await vi.advanceTimersByTimeAsync(30_000)

    await assertion
  })
})
