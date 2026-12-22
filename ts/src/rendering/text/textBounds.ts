import type { Rectangle } from "../../common/structure/rectangle.ts";

/** Which box around a text to measure. */
export const TextBounds = {
    /** The room a line of the font takes up, equally tall for every text. */
    Font: 0,
    /** The visible pixels, relative to the point the text is drawn at. */
    Letters: 1,
} as const;

export type TextBounds = (typeof TextBounds)[keyof typeof TextBounds];

export function textRectangle(
    metrics: TextMetrics,
    bounds: TextBounds,
): Rectangle {
    switch (bounds) {
        case TextBounds.Font:
            return {
                x: 0,
                y: 0,
                width: Math.ceil(metrics.width),
                height: Math.floor(
                    metrics.fontBoundingBoxAscent +
                        metrics.fontBoundingBoxDescent,
                ),
            };
        case TextBounds.Letters:
            return {
                x: -metrics.actualBoundingBoxLeft,
                y: -metrics.actualBoundingBoxAscent,
                width:
                    metrics.actualBoundingBoxLeft +
                    metrics.actualBoundingBoxRight,
                height:
                    metrics.actualBoundingBoxAscent +
                    metrics.actualBoundingBoxDescent,
            };
    }
}
