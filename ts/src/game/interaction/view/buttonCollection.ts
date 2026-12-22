import type { CollapsedButtons, ScaffoldButton } from "./scaffoldButton.ts";

export type ButtonCollection = {
    left: ReadonlyArray<ScaffoldButton>;
    right: ReadonlyArray<ScaffoldButton>;
    collapsedButtons?: CollapsedButtons;
};
