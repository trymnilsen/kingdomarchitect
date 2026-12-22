import { describe, it } from "node:test";
import assert from "node:assert";
import {
    chooseStatusBarWording,
    type StatusBarValues,
} from "../../../../src/game/interaction/view/statusBarWording.ts";

const charWidth = 10;
const measureWidth = (text: string) => text.length * charWidth;

const values: StatusBarValues = {
    phase: "dusk",
    day: 4,
    score: 720,
    population: 5,
    idle: 4,
};

const fullTime = "Dusk  ·  Day 4";
const fullKingdom = "ks: 720  ·  People: 5";
const fullIdle = " (4 idle)";
const minimumGap = 16;
const fullWidth = measureWidth(fullTime + fullKingdom + fullIdle) + minimumGap;

describe("chooseStatusBarWording", () => {
    it("uses the full wording when it fits exactly", () => {
        assert.deepStrictEqual(
            chooseStatusBarWording(values, fullWidth, measureWidth),
            { time: fullTime, kingdom: fullKingdom, idle: fullIdle },
        );
    });

    it("uses the compact wording when one pixel is missing", () => {
        assert.deepStrictEqual(
            chooseStatusBarWording(values, fullWidth - 1, measureWidth),
            { time: "D4", kingdom: "720 · 5", idle: " (4)" },
        );
    });

    it("leaves the idle part out of the text and the width when nobody is idle", () => {
        const nobodyIdle = { ...values, idle: 0 };
        const width = fullWidth - measureWidth(fullIdle);

        assert.deepStrictEqual(
            chooseStatusBarWording(nobodyIdle, width, measureWidth),
            { time: fullTime, kingdom: fullKingdom, idle: null },
        );
        assert.deepStrictEqual(
            chooseStatusBarWording(nobodyIdle, width - 1, measureWidth),
            { time: "D4", kingdom: "720 · 5", idle: null },
        );
    });
});
