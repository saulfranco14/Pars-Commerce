import { describe, expect, it } from "vitest";

import { dailyCapAfterPause, formatCountdown, pauseEnd, secondsUntil, whatsappPace } from "@/features/growth/helpers/whatsappPace";

const NOW = new Date("2026-12-02T20:00:00Z"); // 2:00 p. m. in Mexico City
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString();
const base = { dailyGoal: 20, pausedUntil: null, pausedAt: null, sentToday: 0, recent: [] as string[] };

describe("whatsappPace", () => {
  it("lets the first message go at once", () => {
    const pace = whatsappPace(base, NOW);
    expect(pace).toMatchObject({ blocked: null, waitUntil: null, dailyCap: 20, sentLastHour: 0 });
  });

  it("waits a minute between sends", () => {
    const pace = whatsappPace({ ...base, sentToday: 1, recent: [ago(12)] }, NOW);
    expect(pace.blocked).toBeNull();
    expect(secondsUntil(pace.waitUntil, NOW)).toBe(48);
  });

  it("stops at 10 in the last hour and opens when the oldest of them turns an hour old", () => {
    const recent = Array.from({ length: 10 }, (_, i) => ago(120 + i * 300));
    const pace = whatsappPace({ ...base, sentToday: 10, recent }, NOW);
    expect(pace.blocked).toBe("hour");
    expect(pace.waitUntil?.toISOString()).toBe(new Date(new Date(recent[9]).getTime() + 3_600_000).toISOString());
  });

  it("ignores sends older than an hour", () => {
    const pace = whatsappPace({ ...base, sentToday: 12, recent: [ago(3_700), ago(4_000)] }, NOW);
    expect(pace).toMatchObject({ blocked: null, sentLastHour: 0 });
  });

  it("stops at the daily goal", () => {
    expect(whatsappPace({ ...base, sentToday: 20 }, NOW).blocked).toBe("day");
  });

  it("blocks everything during a pause", () => {
    const pace = whatsappPace({ ...base, pausedAt: ago(600), pausedUntil: new Date(NOW.getTime() + 3_600_000).toISOString() }, NOW);
    expect(pace.blocked).toBe("pause");
  });
});

describe("dailyCapAfterPause", () => {
  const end = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

  it("comes back 5 at a time after a long pause", () => {
    expect(dailyCapAfterPause(20, end(4), end(0.1), NOW)).toBe(5);
    expect(dailyCapAfterPause(20, end(5), end(1.1), NOW)).toBe(10);
    expect(dailyCapAfterPause(20, end(7), end(3.1), NOW)).toBe(20);
  });

  it("keeps the full goal after a short break", () => {
    expect(dailyCapAfterPause(20, end(0.2), end(0.1), NOW)).toBe(20);
  });
});

describe("pauseEnd", () => {
  it("«Hasta mañana» opens at 9:00 a. m. Mexico City time", () => {
    expect(pauseEnd("tomorrow", NOW).toISOString()).toBe("2026-12-03T15:00:00.000Z");
    expect(pauseEnd("week", NOW).toISOString()).toBe("2026-12-09T15:00:00.000Z");
  });
});

describe("formatCountdown", () => {
  it("pads seconds", () => {
    expect(formatCountdown(48)).toBe("0:48");
    expect(formatCountdown(725)).toBe("12:05");
  });
});
