import { describe, expect, it } from "vitest";
import { access, doorFor } from "@/lib/doors";

describe("door registry", () => {
  it("matches CoinGecko issuer names", () => {
    expect(doorFor("xStocks")?.issuer).toBe("xStocks");
    expect(doorFor("Ondo Finance")?.issuer).toBeTruthy();
    expect(doorFor("Ondo Assets")?.sec).toBe("synthetic");
    expect(doorFor("Dinari Assets")?.sec).toBe("custodial");
    expect(doorFor("Reality")).toBeNull();
    expect(doorFor(null)).toBeNull();
  });

  it("answers who can use the door", () => {
    expect(access(doorFor("Backed Assets")!, "US")).toBe("excluded");
    expect(access(doorFor("Backed Assets")!, "SG")).toBe("open");
    expect(access(doorFor("Ondo Assets")!, "UK")).toBe("professional");
    expect(access(doorFor("Dinari Assets")!, "US")).toBe("open");
    expect(access(doorFor("Dinari Assets")!, "UK")).toBe("unknown");
    expect(access(doorFor("Securitize")!, "AU")).toBe("unknown");
    expect(access(doorFor("Securitize")!, "EU")).toBe("open");
  });
});
