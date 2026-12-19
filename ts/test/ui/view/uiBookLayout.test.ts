import { describe, it } from "node:test";
import assert from "node:assert";
import { spriteRefs, type SpriteRef } from "../../../src/asset/sprite.ts";
import type { Point } from "../../../src/common/point.ts";
import type { ComponentDescriptor } from "../../../src/ui/declarative/ui.ts";
import {
    UIBookLayoutPage,
    uiBookLayout,
    type UIBookLayoutTab,
} from "../../../src/ui/declarative/uiBookLayout.ts";
import { uiButton } from "../../../src/ui/declarative/uiButton.ts";
import { fillUiSize } from "../../../src/ui/uiSize.ts";
import {
    createPointerHarness,
    type CapturedNinePatch,
    type PointerHarness,
} from "../declarative/pointerTestHarness.ts";

const NARROW_WIDTH = 400;
const WIDE_WIDTH = 800;
const SCREEN_HEIGHT = 640;
const NARROW_CENTER: Point = { x: NARROW_WIDTH / 2, y: SCREEN_HEIGHT / 2 };
const NARROW_LEFT_EDGE: Point = { x: 5, y: SCREEN_HEIGHT / 2 };
const NARROW_RIGHT_EDGE: Point = { x: NARROW_WIDTH - 5, y: SCREEN_HEIGHT / 2 };

type TestBook = {
    render: () => ComponentDescriptor;
    taps: { left: number; right: number };
};

// Each page is one button that fills the page. A tap anywhere on the page
// content reaches it. The active page is held the way a view would hold it.
function createBook(
    initialPage: UIBookLayoutPage,
    tabs?: UIBookLayoutTab[],
): TestBook {
    const taps = { left: 0, right: 0 };
    let activePage = initialPage;

    const render = () =>
        uiBookLayout({
            leftPage: uiButton({
                width: fillUiSize,
                height: fillUiSize,
                onTap: () => {
                    taps.left += 1;
                },
            }),
            rightPage: uiButton({
                width: fillUiSize,
                height: fillUiSize,
                onTap: () => {
                    taps.right += 1;
                },
            }),
            activePage,
            onActivePageChange: (page) => {
                activePage = page;
            },
            tabs,
        });

    return { render, taps };
}

// Returns whether the UI owned the gesture.
function tap(harness: PointerHarness, point: Point): boolean {
    harness.pointerDown(point);
    return harness.pointerUp(point);
}

function drawn(harness: PointerHarness, sprite: SpriteRef): CapturedNinePatch {
    const patch = harness.ninePatches.find((patch) => patch.sprite === sprite);
    assert.ok(patch, "sprite was not drawn");
    return patch;
}

function centerOf(patch: CapturedNinePatch): Point {
    return {
        x: patch.x + patch.width / 2,
        y: patch.y + patch.height / 2,
    };
}

function isFullyOnScreen(patch: CapturedNinePatch, width: number): boolean {
    return patch.x >= 0 && patch.x + patch.width <= width;
}

function isPartlyOnScreen(patch: CapturedNinePatch, width: number): boolean {
    const startsOnScreen = patch.x < width;
    const endsOnScreen = patch.x + patch.width > 0;
    return startsOnScreen && endsOnScreen && !isFullyOnScreen(patch, width);
}

describe("uiBookLayout", () => {
    it("shows the left page with the right page as a strip when the left page is active on a narrow screen", () => {
        const harness = createPointerHarness(NARROW_WIDTH, SCREEN_HEIGHT);
        const book = createBook(UIBookLayoutPage.Left);
        harness.render(book.render());

        const leftPage = drawn(harness, spriteRefs.book_left);
        const rightPage = drawn(harness, spriteRefs.book_right);
        assert.ok(isFullyOnScreen(leftPage, NARROW_WIDTH));
        assert.ok(isPartlyOnScreen(rightPage, NARROW_WIDTH));

        tap(harness, NARROW_CENTER);
        assert.deepStrictEqual(book.taps, { left: 1, right: 0 });
    });

    it("shows the right page with the left page as a strip when the right page is active on a narrow screen", () => {
        const harness = createPointerHarness(NARROW_WIDTH, SCREEN_HEIGHT);
        const book = createBook(UIBookLayoutPage.Right);
        harness.render(book.render());

        const leftPage = drawn(harness, spriteRefs.book_left);
        const rightPage = drawn(harness, spriteRefs.book_right);
        assert.ok(isFullyOnScreen(rightPage, NARROW_WIDTH));
        assert.ok(isPartlyOnScreen(leftPage, NARROW_WIDTH));

        tap(harness, NARROW_CENTER);
        assert.deepStrictEqual(book.taps, { left: 0, right: 1 });
    });

    it("turns to the other page when its strip is tapped, without tapping what is on it", () => {
        const harness = createPointerHarness(NARROW_WIDTH, SCREEN_HEIGHT);
        const book = createBook(UIBookLayoutPage.Left);

        harness.render(book.render());
        const rightStripHandled = tap(harness, NARROW_RIGHT_EDGE);
        harness.render(book.render());

        // An unhandled tap would count as a tap on the scrim and close the
        // modal the book sits in.
        assert.strictEqual(rightStripHandled, true);
        assert.deepStrictEqual(book.taps, { left: 0, right: 0 });
        tap(harness, NARROW_CENTER);
        assert.deepStrictEqual(book.taps, { left: 0, right: 1 });

        const leftStripHandled = tap(harness, NARROW_LEFT_EDGE);
        harness.render(book.render());

        assert.strictEqual(leftStripHandled, true);
        assert.deepStrictEqual(book.taps, { left: 0, right: 1 });
        tap(harness, NARROW_CENTER);
        assert.deepStrictEqual(book.taps, { left: 1, right: 1 });
    });

    it("shows both pages on a wide screen and lets both take taps", () => {
        const harness = createPointerHarness(WIDE_WIDTH, SCREEN_HEIGHT);
        const book = createBook(UIBookLayoutPage.Left);
        harness.render(book.render());

        const leftPage = drawn(harness, spriteRefs.book_left);
        const rightPage = drawn(harness, spriteRefs.book_right);
        assert.ok(isFullyOnScreen(leftPage, WIDE_WIDTH));
        assert.ok(isFullyOnScreen(rightPage, WIDE_WIDTH));

        tap(harness, centerOf(rightPage));
        assert.deepStrictEqual(book.taps, { left: 0, right: 1 });
        tap(harness, centerOf(leftPage));
        assert.deepStrictEqual(book.taps, { left: 1, right: 1 });
    });

    it("keeps the tabs tappable beside the left page on a narrow screen", () => {
        const harness = createPointerHarness(NARROW_WIDTH, SCREEN_HEIGHT);
        const tappedTabs: number[] = [];
        const onTap = (index: number) => {
            tappedTabs.push(index);
        };
        const book = createBook(UIBookLayoutPage.Left, [
            { icon: spriteRefs.wood_resource, isSelected: true, onTap },
            { icon: spriteRefs.stone, isSelected: false, onTap },
        ]);
        harness.render(book.render());

        const tabs = harness.ninePatches.filter(
            (patch) => patch.sprite === spriteRefs.book_tab,
        );
        assert.strictEqual(tabs.length, 2);
        assert.ok(isFullyOnScreen(tabs[1], NARROW_WIDTH));

        tap(harness, centerOf(tabs[1]));
        assert.deepStrictEqual(tappedTabs, [1]);
    });
});
