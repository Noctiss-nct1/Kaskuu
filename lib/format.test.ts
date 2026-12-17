import { describe, expect, it } from "vitest";
import { dayKey, fmtDate, fmtDateTime, fmtDay, fromLocalInput, monthKey, monthLabel, startOfLocalDay, startOfLocalMonth, timeAgo, toLocalInput } from "./format";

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

describe("format tanggal dua bahasa", () => {
  const d = "2026-12-16T00:30:00Z"; // 16 Des 2026 08:30 WITA, hari Rabu
  it("Indonesia tetap seperti semula", () => {
    expect(fmtDate(d)).toBe("16 Des 2026");
    expect(fmtDay(d)).toBe("Rab, 16 Des 2026");
    expect(monthLabel("2026-12")).toBe("Desember 2026");
    expect(fmtDateTime(d)).toBe("16 Des 2026 08:30");
  });
  it("Inggris memakai bulan dulu: Dec 16, 2026", () => {
    expect(fmtDate(d, "en")).toBe("Dec 16, 2026");
    expect(fmtDay(d, "en")).toBe("Wed, Dec 16, 2026");
    expect(monthLabel("2026-12", false, "en")).toBe("December 2026");
    expect(monthLabel("2026-12", true, "en")).toBe("Dec 26");
    expect(fmtDateTime(d, "en")).toBe("Dec 16, 2026 08:30");
  });
  it("waktu relatif dalam Inggris", () => {
    const now = new Date("2026-12-16T01:00:00Z").getTime();
    expect(timeAgo("2026-12-16T00:58:00Z", now, "en")).toBe("2 min ago");
    expect(timeAgo("2026-12-15T22:00:00Z", now, "en")).toBe("3 h ago");
  });
});
