import { calculateMinimumReceived, formatDuration, formatFees } from "./format"

describe("calculateMinimumReceived", () => {
  it("applies slippage to amount", () => {
    expect(calculateMinimumReceived("1000000", "0.5")).toBe("995000")
  })

  it("handles zero slippage", () => {
    expect(calculateMinimumReceived("1000000", "0")).toBe("1000000")
  })

  it("floors to integer", () => {
    expect(calculateMinimumReceived("1000001", "0.5")).toBe("995000")
  })

  it("handles zero amount", () => {
    expect(calculateMinimumReceived("0", "0.5")).toBe("0")
  })

  it("handles large amounts", () => {
    expect(calculateMinimumReceived("999999999999999999", "1")).toBe("989999999999999999")
  })

  // BigNumber strict mode (v10+ default) throws on inputs like "." or "abc".
  // SlippageControl persists mid-input slippage values through localStorage,
  // so these can re-enter via the route memos on the next session.
  it("treats a bare decimal slippage as zero instead of throwing", () => {
    expect(calculateMinimumReceived("1000000", ".")).toBe("1000000")
  })

  it("treats a bare decimal amount as zero instead of throwing", () => {
    expect(calculateMinimumReceived(".", "0.5")).toBe("0")
  })

  it("treats empty slippage as zero", () => {
    expect(calculateMinimumReceived("1000000", "")).toBe("1000000")
  })
})

describe("formatDuration", () => {
  it("handles pure seconds", () => {
    expect(formatDuration(1)).toBe("1s")
    expect(formatDuration(59)).toBe("59s")
  })

  it("handles zero duration", () => {
    expect(formatDuration(0)).toBe(undefined)
  })

  it("converts full minutes", () => {
    expect(formatDuration(60)).toBe("1m")
    expect(formatDuration(150)).toBe("2m 30s") // 150 = 2*60 + 30
  })

  it("converts full hours", () => {
    expect(formatDuration(3600)).toBe("1h")
    expect(formatDuration(3661)).toBe("1h 1m 1s")
  })

  it("converts full days", () => {
    expect(formatDuration(24 * 3600)).toBe("1d")
    expect(formatDuration(90061)).toBe("1d 1h 1m 1s") // 86400 + 3600 + 60 + 1
  })

  it("formats combined weeks, days, hours, minutes, seconds", () => {
    const combinedSeconds =
      1 * 24 * 3600 + // 2 days
      2 * 3600 + // 3 hours
      3 * 60 + // 4 minutes
      4 // 5 seconds

    expect(formatDuration(combinedSeconds)).toBe("1d 2h 3m 4s")
  })

  it("drops zero-count units", () => {
    expect(formatDuration(3600)).toBe("1h")
  })
})

describe("formatFees", () => {
  const INIT = { chain_id: "interwoven-1", denom: "uinit", decimals: 6, symbol: "INIT" }
  const USDC = { chain_id: "1", denom: "0xA0b8", decimals: 6, symbol: "USDC" }

  it("returns undefined without fees", () => {
    expect(formatFees()).toBeUndefined()
  })

  it("formats a single fee entry", () => {
    const fees = [{ amount: "1234567", origin_asset: INIT }]
    // @ts-expect-error unused values are not defined
    expect(formatFees(fees)).toBe("1.234567 INIT")
  })

  it("formats fees in different assets separately", () => {
    const fees = [
      { amount: "1000000", origin_asset: INIT },
      { amount: "500", origin_asset: { ...USDC, decimals: 0 } },
    ]
    // @ts-expect-error unused values are not defined
    expect(formatFees(fees)).toBe("1.000000 INIT, 500 USDC")
  })

  it("sums fees paid in the same asset", () => {
    const fees = [
      { amount: "953", origin_asset: USDC },
      { amount: "1000000", origin_asset: INIT },
      { amount: "18", origin_asset: USDC },
    ]
    // @ts-expect-error unused values are not defined
    expect(formatFees(fees)).toBe("0.000971 USDC, 1.000000 INIT")
  })

  it("keeps the same symbol on different chains separate", () => {
    const fees = [
      { amount: "953", origin_asset: USDC },
      { amount: "18", origin_asset: { ...USDC, chain_id: "8453" } },
    ]
    // @ts-expect-error unused values are not defined
    expect(formatFees(fees)).toBe("0.000953 USDC, 0.000018 USDC")
  })

  it("treats an unquoted amount as zero", () => {
    const fees = [
      { amount: "953", origin_asset: USDC },
      { amount: "", origin_asset: USDC },
      { origin_asset: USDC },
    ]
    // @ts-expect-error unused values are not defined
    expect(formatFees(fees)).toBe("0.000953 USDC")
  })

  it("limits decimal places to 6", () => {
    const fees = [{ amount: "123456789", origin_asset: { ...INIT, decimals: 8, symbol: "ETH" } }]
    // @ts-expect-error unused values are not defined
    expect(formatFees(fees)).toBe("1.234567 ETH")
  })
})
