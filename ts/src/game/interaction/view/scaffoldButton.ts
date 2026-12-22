import type { SpriteRef } from "../../../asset/sprite.ts";

export type ButtonAppearance = {
    text: string;
    icon?: SpriteRef;
    /** Short text shown in the corner of the icon tile. */
    badge?: string;
};

export type ScaffoldButton = ButtonAppearance & {
    onClick?: () => void;
    children?: ReadonlyArray<ScaffoldButton>;
};

export type ScaffoldSide = "left" | "right";

/** The single button that replaces each side of the bar when it collapses. */
export type CollapsedButtons = Partial<Record<ScaffoldSide, ButtonAppearance>>;
