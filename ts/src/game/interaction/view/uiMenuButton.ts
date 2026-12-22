import { spriteRefs, type SpriteRef } from "../../../asset/sprite.ts";
import { log } from "../../../common/logging/logger.ts";
import { allSides } from "../../../common/sides.ts";
import {
    actionbarTextStyle,
    type TextStyle,
} from "../../../rendering/text/textStyle.ts";
import {
    createComponent,
    type ComponentDescriptor,
} from "../../../ui/declarative/ui.ts";
import { uiBox } from "../../../ui/declarative/uiBox.ts";
import { uiImage } from "../../../ui/declarative/uiImage.ts";
import { uiStack } from "../../../ui/declarative/uiStack.ts";
import { uiText } from "../../../ui/declarative/uiText.ts";
import { uiAlignment } from "../../../ui/uiAlignment.ts";
import {
    colorBackground,
    ninePatchBackground,
} from "../../../ui/uiBackground.ts";
import { wrapUiSize } from "../../../ui/uiSize.ts";
import type { ButtonAppearance } from "./scaffoldButton.ts";

const tileSize = 56;
const iconSize = 32;

const badgeFill = "rgba(30, 30, 30, 1)";
const badgeTextStyle: TextStyle = {
    color: "white",
    font: "Silkscreen",
    size: 12,
};

type UiMenuButtonProps = {
    appearance: ButtonAppearance;
    /** Relative to the left edge of the button. Centered when omitted. */
    tileCenterX?: number;
    onTap?: () => void;
};

export const uiMenuButton = createComponent<UiMenuButtonProps>(
    ({ props, constraints, measureDescriptor, withPointerTap }) => {
        const { appearance, onTap } = props;
        if (onTap) {
            withPointerTap(() => {
                log.debug("Menu button tapped", { text: appearance.text });
                onTap();
            });
        }

        const textLabel = label(appearance.text);
        const labelSize = measureDescriptor("label", textLabel, constraints);
        const width = Math.max(tileSize, labelSize.width);
        const tileCenterX = props.tileCenterX ?? width / 2;

        return {
            size: { width, height: tileSize + labelSize.height },
            children: [
                {
                    ...tile(appearance),
                    offset: { x: tileCenterX - tileSize / 2, y: 0 },
                    size: { width: tileSize, height: tileSize },
                },
                {
                    ...textLabel,
                    offset: { x: (width - labelSize.width) / 2, y: tileSize },
                    size: labelSize,
                },
            ],
        };
    },
    { displayName: "UiMenuButton" },
);

function tile(appearance: ButtonAppearance): ComponentDescriptor {
    const layers = [iconTile(appearance.icon)];
    if (appearance.badge) {
        layers.push(cornerBadge(appearance.badge));
    }
    return uiStack({ width: tileSize, height: tileSize, children: layers });
}

function iconTile(sprite: SpriteRef | undefined): ComponentDescriptor {
    let icon: ComponentDescriptor | undefined;
    if (sprite) {
        icon = uiImage({ sprite, width: iconSize, height: iconSize });
    }
    return uiBox({
        width: tileSize,
        height: tileSize,
        background: ninePatchBackground({
            sprite: spriteRefs.stone_slate_background_2x,
            sides: allSides(8),
        }),
        child: icon,
    });
}

function cornerBadge(text: string): ComponentDescriptor {
    return uiBox({
        width: tileSize,
        height: tileSize,
        alignment: uiAlignment.bottomRight,
        child: uiBox({
            width: wrapUiSize,
            height: wrapUiSize,
            padding: 2,
            background: colorBackground(badgeFill),
            child: uiText({ content: text, textStyle: badgeTextStyle }),
        }),
    });
}

function label(text: string): ComponentDescriptor {
    return uiBox({
        width: wrapUiSize,
        height: wrapUiSize,
        padding: 8,
        child: uiText({ textStyle: actionbarTextStyle, content: text }),
        background: ninePatchBackground({
            sprite: spriteRefs.book_border,
            sides: allSides(8),
        }),
    });
}
