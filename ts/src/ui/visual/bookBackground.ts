import { spriteRefs } from "../../asset/sprite.ts";
import { type Point } from "../../common/point.ts";
import { allSides } from "../../common/sides.ts";
import { type UIRenderScope } from "../../rendering/uiRenderContext.ts";
import { type UIBackground } from "../uiBackground.ts";
import { type UISize } from "../uiSize.ts";

export class OpenBookUIBackground implements UIBackground {
    draw(context: UIRenderScope, screenPosition: Point, size: UISize): void {
        const pageWidth = size.width / 2;

        context.drawNinePatchSprite({
            sprite: spriteRefs.book_left,
            sides: allSides(32),
            height: size.height,
            width: pageWidth,
            scale: 2,
            x: screenPosition.x,
            y: screenPosition.y,
        });
        context.drawNinePatchSprite({
            sprite: spriteRefs.book_right,
            sides: allSides(32),
            height: size.height,
            width: pageWidth,
            scale: 2,
            x: screenPosition.x + pageWidth,
            y: screenPosition.y,
        });
    }
}
