import type { SpriteDefinition } from "../asset/sprite.ts";
import type { Rectangle } from "../common/structure/rectangle.ts";
import type { TextBounds } from "../rendering/text/textBounds.ts";
import type { TextStyle } from "../rendering/text/textStyle.ts";
import type { UISize } from "./uiSize.ts";

export type UILayoutScope = {
    measureText(
        text: string,
        textStyle: TextStyle,
        bounds?: TextBounds,
    ): Rectangle;
    measureSprite(sprite: SpriteDefinition): UISize;
};
