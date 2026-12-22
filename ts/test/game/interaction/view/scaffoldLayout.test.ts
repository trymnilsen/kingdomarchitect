import { describe, it } from "node:test";
import assert from "node:assert";
import {
    chooseScaffoldLayout,
    placeButton,
    placeMenu,
    rowTileCenters,
    rowWidth,
} from "../../../../src/game/interaction/view/scaffoldLayout.ts";

const spacing = 8;

describe("chooseScaffoldLayout", () => {
    const left = { full: 300, collapsed: 90 };
    const right = { full: 400, collapsed: 60 };

    it("shows everything while both sides and the gap fit", () => {
        const needed = 300 + spacing + 400;
        assert.strictEqual(
            chooseScaffoldLayout(needed, left, right),
            "everythingVisible",
        );
        assert.strictEqual(
            chooseScaffoldLayout(needed - 1, left, right),
            "leftCollapsed",
        );
    });

    it("collapses the right side when collapsing the left is not enough", () => {
        const needed = 90 + spacing + 400;
        assert.strictEqual(
            chooseScaffoldLayout(needed, left, right),
            "leftCollapsed",
        );
        assert.strictEqual(
            chooseScaffoldLayout(needed - 1, left, right),
            "bothCollapsed",
        );
    });

    it("needs no gap beside an empty side", () => {
        const empty = { full: 0, collapsed: 0 };
        assert.strictEqual(
            chooseScaffoldLayout(300, left, empty),
            "everythingVisible",
        );
        assert.strictEqual(
            chooseScaffoldLayout(400, empty, right),
            "everythingVisible",
        );
        assert.strictEqual(
            chooseScaffoldLayout(399, empty, right),
            "bothCollapsed",
        );
    });
});

describe("rowTileCenters", () => {
    it("centers each tile on its button", () => {
        const sizes = [
            { width: 60, height: 92 },
            { width: 80, height: 92 },
        ];
        assert.deepStrictEqual(rowTileCenters(sizes, 24), [
            24 + 30,
            24 + 60 + spacing + 40,
        ]);
    });
});

describe("placeButton", () => {
    it("keeps the tile in place when the label meets the edge", () => {
        const size = { width: 200, height: 92 };
        assert.deepStrictEqual(placeButton(size, 150, 500, 400), {
            offset: { x: 50, y: 408 },
            size,
            tileCenterX: 100,
        });
        assert.deepStrictEqual(placeButton(size, 365, 500, 400), {
            offset: { x: 200, y: 408 },
            size,
            tileCenterX: 165,
        });
    });
});

describe("rowWidth", () => {
    it("counts gaps only between items", () => {
        assert.strictEqual(rowWidth([]), 0);
        assert.strictEqual(rowWidth([{ width: 60, height: 92 }]), 60);
        assert.strictEqual(
            rowWidth([
                { width: 60, height: 92 },
                { width: 80, height: 72 },
                { width: 20, height: 92 },
            ]),
            160 + 2 * spacing,
        );
    });
});

describe("placeMenu", () => {
    const screenWidth = 400;
    const height = 92;
    const step = height + spacing;
    const narrow = { width: 60, height };
    const wide = { width: 200, height };

    it("stacks upward around the given center", () => {
        const centerX = 190;
        assert.deepStrictEqual(
            placeMenu([narrow, wide], centerX, 700, screenWidth),
            [
                {
                    offset: { x: 160, y: 700 - step },
                    size: narrow,
                    tileCenterX: 30,
                },
                {
                    offset: { x: 90, y: 700 - 2 * step },
                    size: wide,
                    tileCenterX: 100,
                },
            ],
        );
    });

    it("keeps tiles in line when a label meets the right edge", () => {
        const centerX = 365;
        assert.deepStrictEqual(
            placeMenu([narrow, wide], centerX, 700, screenWidth),
            [
                {
                    offset: { x: 335, y: 700 - step },
                    size: narrow,
                    tileCenterX: 30,
                },
                {
                    offset: { x: 200, y: 700 - 2 * step },
                    size: wide,
                    tileCenterX: 165,
                },
            ],
        );
    });

    it("keeps tiles in line when a label meets the left edge", () => {
        const centerX = 35;
        assert.deepStrictEqual(
            placeMenu([narrow, wide], centerX, 700, screenWidth),
            [
                {
                    offset: { x: 5, y: 700 - step },
                    size: narrow,
                    tileCenterX: 30,
                },
                {
                    offset: { x: 0, y: 700 - 2 * step },
                    size: wide,
                    tileCenterX: 35,
                },
            ],
        );
    });

    it("continues to the left on the right half of the screen", () => {
        const centerX = 365;
        assert.deepStrictEqual(
            placeMenu([wide, narrow, narrow], centerX, 2 * step, screenWidth),
            [
                { offset: { x: 200, y: step }, size: wide, tileCenterX: 165 },
                { offset: { x: 335, y: 0 }, size: narrow, tileCenterX: 30 },
                {
                    offset: { x: 200 - spacing - 60, y: step },
                    size: narrow,
                    tileCenterX: 30,
                },
            ],
        );
    });

    it("continues to the right on the left half of the screen", () => {
        const centerX = 35;
        assert.deepStrictEqual(
            placeMenu([wide, narrow, narrow], centerX, 2 * step, screenWidth),
            [
                { offset: { x: 0, y: step }, size: wide, tileCenterX: 35 },
                { offset: { x: 5, y: 0 }, size: narrow, tileCenterX: 30 },
                {
                    offset: { x: 200 + spacing, y: step },
                    size: narrow,
                    tileCenterX: 30,
                },
            ],
        );
    });
});
