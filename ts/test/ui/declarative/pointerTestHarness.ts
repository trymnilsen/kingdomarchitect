import type { SpriteRef } from "../../../src/asset/sprite.ts";
import type { Point } from "../../../src/common/point.ts";
import type { RenderScope } from "../../../src/rendering/renderScope.ts";
import {
    UiRenderer,
    type ComponentDescriptor,
} from "../../../src/ui/declarative/ui.ts";

/**
 * A rectangle captured from the fake render scope. Backgrounds draw with
 * drawScreenSpaceRectangle, so the captured fill tells a test which background
 * a component drew. That is how a test sees pressed versus normal.
 */
export type CapturedRect = {
    fill: string;
    x: number;
    y: number;
    width: number;
    height: number;
};

export type CapturedNinePatch = {
    sprite: SpriteRef;
    x: number;
    y: number;
    width: number;
    height: number;
};

export type CapturedText = {
    text: string;
    x: number;
    y: number;
};

/**
 * Drives a real UiRenderer with no canvas so interaction can be tested from end
 * to end. Render a tree, send pointer events, render again, and check what was
 * drawn. The real loop renders after every input, so call
 * {@link PointerHarness.render} after a pointer event to see the new state.
 */
export type PointerHarness = {
    /** Render or re-render the tree. Clears the captured draws first. */
    render(descriptor: ComponentDescriptor | null): void;
    /** @returns whether the press landed on an interactive component. */
    pointerDown(point: Point): boolean;
    /** Move the pointer during a press, as on a drag. */
    pointerMove(point: Point): void;
    /** @returns whether the UI owned the gesture, see UiRenderer.onPointerUp. */
    pointerUp(point: Point): boolean;
    /** Abandon the current press, as on a system-cancelled touch. */
    pointerCancel(): void;
    /** Rectangles drawn during the most recent render, in draw order. */
    rects: CapturedRect[];
    /** Nine-patches drawn during the most recent render, in draw order. */
    ninePatches: CapturedNinePatch[];
    /** Lines of text drawn during the most recent render, in draw order. */
    texts: CapturedText[];
};

/**
 * Builds a {@link PointerHarness} backed by a fake RenderScope. Text measures
 * 8px per character. Rectangles, nine-patches and text are recorded, and sprite
 * draws are dropped.
 */
export function createPointerHarness(
    width: number = 200,
    height: number = 200,
): PointerHarness {
    const rects: CapturedRect[] = [];
    const ninePatches: CapturedNinePatch[] = [];
    const texts: CapturedText[] = [];

    const scope = {
        get size() {
            return { width, height };
        },
        measureText: (text: string) => ({
            x: 0,
            y: 0,
            width: text.length * 8,
            height: 16,
        }),
        drawScreenSpaceRectangle: (config: {
            fill: string;
            x: number;
            y: number;
            width: number;
            height: number;
        }) => {
            rects.push({
                fill: config.fill,
                x: config.x,
                y: config.y,
                width: config.width,
                height: config.height,
            });
        },
        drawNinePatchSprite: (config: CapturedNinePatch) => {
            ninePatches.push({
                sprite: config.sprite,
                x: config.x,
                y: config.y,
                width: config.width,
                height: config.height,
            });
        },
        drawScreenspaceText: (config: CapturedText) => {
            texts.push({ text: config.text, x: config.x, y: config.y });
        },
        drawScreenSpaceSprite: () => {},
        // Clip nodes wrap their subtree draw in this. The fake just runs the
        // body so a clipped subtree still draws and lays out as normal.
        drawWithClip: (_bounds: unknown, fn: (scope: RenderScope) => void) => {
            fn(scope);
        },
    } as unknown as RenderScope;

    const renderer = new UiRenderer(scope);

    return {
        render(descriptor) {
            rects.length = 0;
            ninePatches.length = 0;
            texts.length = 0;
            renderer.renderComponent(descriptor);
        },
        pointerDown: (point) => renderer.onPointerDown(point),
        pointerMove: (point) => renderer.onPointerMove(point),
        pointerUp: (point) => renderer.onPointerUp(point),
        pointerCancel: () => renderer.onPointerCancel(),
        rects,
        ninePatches,
        texts,
    };
}
