import { describe, expect, it } from "vitest";
import { dayKey, fromLocalInput, monthKey, startOfLocalDay, startOfLocalMonth, toLocalInput } from "./format";

describe("zona waktu WITA (UTC+8)", () => {
  it("awal hari dan awal bulan jatuh 8 jam sebelum tengah malam UTC", () => {
    expect(startOfLocalDay("2026-12-16").toISOString()).toBe("2026-12-15T16:00:00.000Z");
    expect(startOfLocalMonth("2026-12").toISOString()).toBe("2026-11-30T16:00:00.000Z");
  });
  it("hari dan bulan ditentukan menurut WITA", () => {
    expect(dayKey("2026-12-15T16:30:00Z")).toBe("2026-12-16");
    expect(monthKey("2026-12-31T16:00:00Z")).toBe("2027-01");
  });
  it("nilai input datetime-local bolak-balik", () => {
    expect(toLocalInput("2026-12-15T16:30:00Z")).toBe("2026-12-16T00:30");
    expect(fromLocalInput("2026-12-16T00:30")).toBe("2026-12-15T16:30:00.000Z");
    expect(fromLocalInput("bukan tanggal")).toBeNull();
  });
});
