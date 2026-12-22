import { describe, it } from "node:test";
import assert from "node:assert";
import {
    TextBounds,
    textRectangle,
} from "../../../src/rendering/text/textBounds.ts";

describe("textRectangle", () => {
    // Letters that start 1px right of and 3px below the point they are drawn at.
    const metrics = {
        width: 11.2,
        fontBoundingBoxAscent: 4.5,
        fontBoundingBoxDescent: 16,
        actualBoundingBoxLeft: -1,
        actualBoundingBoxRight: 10,
        actualBoundingBoxAscent: -3,
        actualBoundingBoxDescent: 13,
    } as TextMetrics;

    it("measures the line of the font in whole pixels", () => {
        assert.deepStrictEqual(textRectangle(metrics, TextBounds.Font), {
            x: 0,
            y: 0,
            width: 12,
            height: 20,
        });
    });

    it("measures where the visible letters are", () => {
        assert.deepStrictEqual(textRectangle(metrics, TextBounds.Letters), {
            x: 1,
            y: 3,
            width: 9,
            height: 10,
        });
    });
});
