import { describe, it } from "node:test";
import assert from "node:assert";
import { spriteRefs } from "../../../../src/asset/sprite.ts";
import type { ScaffoldButton } from "../../../../src/game/interaction/view/scaffoldButton.ts";
import { uiScaffold } from "../../../../src/game/interaction/view/uiScaffold.ts";
import { createPointerHarness } from "../../../ui/declarative/pointerTestHarness.ts";

const heldItemText = "Block of wood ×8";

/** A worker's bar: too wide for a phone even with the left side collapsed. */
function createWorkerBar(width: number) {
    const performed: string[] = [];
    const action = (text: string): ScaffoldButton => ({
        text,
        onClick: () => performed.push(text),
    });
    let heldButton: ScaffoldButton = {
        text: heldItemText,
        children: [action("Deposit")],
    };
    const harness = createPointerHarness(width, 800);
    const render = () =>
        harness.render(
            uiScaffold({
                leftButtons: [
                    action("Interact"),
                    { text: "Stance", children: [action("Aggressive")] },
                ],
                rightButtons: [
                    {
                        text: "Primary",
                        children: [action("Unequip"), action("Attack")],
                    },
                    { text: "Secondary", children: [action("Equip")] },
                    heldButton,
                ],
                collapsedButtons: { right: { text: "Gear", badge: "×8" } },
            }),
        );
    render();

    return {
        performed,
        visibleTexts: () => harness.texts.map((drawn) => drawn.text),
        ninePatches: harness.ninePatches,
        tileLeftEdges: () =>
            harness.ninePatches
                .filter(
                    (drawn) =>
                        drawn.sprite === spriteRefs.stone_slate_background_2x,
                )
                .map((drawn) => drawn.x),
        emptyHands() {
            heldButton = { text: "Held" };
            render();
        },
        tap(text: string) {
            const label = harness.texts.find((drawn) => drawn.text === text);
            if (!label) {
                throw new Error(`No button labelled ${text}`);
            }
            const point = { x: label.x + 1, y: label.y + 1 };
            harness.pointerDown(point);
            harness.pointerUp(point);
            render();
        },
    };
}

const wideWidth = 900;
const phoneWidth = 320;
/** Too narrow for the right side even when the worker holds nothing. */
const narrowPhoneWidth = 300;
const collapsedBar = ["Actions", "×8", "Gear"];

describe("uiScaffold", () => {
    it("shows every button when they fit", () => {
        const bar = createWorkerBar(wideWidth);
        assert.deepStrictEqual(bar.visibleTexts(), [
            "Interact",
            "Stance",
            "Primary",
            "Secondary",
            heldItemText,
        ]);
    });

    it("collapses each side into its own button", () => {
        const bar = createWorkerBar(phoneWidth);
        assert.deepStrictEqual(bar.visibleTexts(), collapsedBar);
    });

    it("opens a collapsed side and goes back up through its bar button", () => {
        const bar = createWorkerBar(phoneWidth);
        const gearMenu = [
            ...collapsedBar,
            "Primary",
            "Secondary",
            heldItemText,
        ];

        bar.tap("Gear");
        assert.deepStrictEqual(bar.visibleTexts(), gearMenu);

        bar.tap("Primary");
        assert.deepStrictEqual(bar.visibleTexts(), [
            "Actions",
            "Primary",
            "Unequip",
            "Attack",
        ]);

        bar.tap("Primary");
        assert.deepStrictEqual(bar.visibleTexts(), gearMenu);

        bar.tap("Gear");
        assert.deepStrictEqual(bar.visibleTexts(), collapsedBar);
    });

    it("runs a nested action and closes the menu", () => {
        const bar = createWorkerBar(phoneWidth);
        bar.tap("Gear");
        bar.tap("Primary");
        bar.tap("Unequip");

        assert.deepStrictEqual(bar.performed, ["Unequip"]);
        assert.deepStrictEqual(bar.visibleTexts(), collapsedBar);
    });

    it("closes the menu of a held item that is put down", () => {
        const bar = createWorkerBar(narrowPhoneWidth);
        bar.tap("Gear");
        bar.tap(heldItemText);
        assert.deepStrictEqual(bar.visibleTexts(), [
            "Actions",
            heldItemText,
            "Deposit",
        ]);

        bar.emptyHands();
        assert.deepStrictEqual(bar.visibleTexts(), collapsedBar);

        bar.tap("Gear");
        assert.deepStrictEqual(bar.visibleTexts(), [
            ...collapsedBar,
            "Primary",
            "Secondary",
            "Held",
        ]);
    });

    it("closes the menu of a side that is no longer collapsed", () => {
        const bar = createWorkerBar(phoneWidth);
        bar.tap("Gear");
        bar.emptyHands();
        assert.deepStrictEqual(bar.visibleTexts(), [
            "Actions",
            "Primary",
            "Secondary",
            "Held",
        ]);
    });

    it("keeps a nested menu open when its side is no longer collapsed", () => {
        const bar = createWorkerBar(phoneWidth);
        bar.tap("Gear");
        bar.tap("Primary");
        bar.emptyHands();
        assert.deepStrictEqual(bar.visibleTexts(), [
            "Actions",
            "Primary",
            "Secondary",
            "Held",
            "Unequip",
            "Attack",
        ]);
    });

    it("switches menu when the other side is tapped", () => {
        const bar = createWorkerBar(phoneWidth);
        bar.tap("Gear");
        bar.tap("Actions");
        assert.deepStrictEqual(bar.visibleTexts(), [
            ...collapsedBar,
            "Interact",
            "Stance",
        ]);
    });

    it("lines menu tiles up with the tile of the bar button", () => {
        const bar = createWorkerBar(phoneWidth);
        const [actions, gear] = bar.tileLeftEdges();

        bar.tap("Actions");
        assert.deepStrictEqual(bar.tileLeftEdges(), [
            actions,
            gear,
            actions,
            actions,
        ]);

        bar.tap("Gear");
        assert.deepStrictEqual(bar.tileLeftEdges(), [
            actions,
            gear,
            gear,
            gear,
            gear,
        ]);

        bar.tap(heldItemText);
        assert.deepStrictEqual(bar.tileLeftEdges(), [actions, gear, gear]);
    });

    it("keeps an open menu inside the screen", () => {
        const bar = createWorkerBar(phoneWidth);
        bar.tap("Gear");
        for (const drawn of bar.ninePatches) {
            assert.ok(drawn.x >= 0, `button starts at ${drawn.x}`);
            assert.ok(
                drawn.x + drawn.width <= phoneWidth,
                `button ends at ${drawn.x + drawn.width}`,
            );
            assert.ok(drawn.y >= 0, `button starts at ${drawn.y}`);
        }
    });
});
