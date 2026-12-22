import { log } from "../../../common/logging/logger.ts";
import {
    createComponent,
    type ComponentDescriptor,
    type PlacedChild,
} from "../../../ui/declarative/ui.ts";
import type { UISize } from "../../../ui/uiSize.ts";
import type {
    ButtonAppearance,
    CollapsedButtons,
    ScaffoldButton,
    ScaffoldSide,
} from "./scaffoldButton.ts";
import {
    buttonSpacing,
    chooseScaffoldLayout,
    placeButton,
    placeMenu,
    rowTileCenters,
    rowWidth,
    type ButtonPlacement,
} from "./scaffoldLayout.ts";
import { uiMenuButton } from "./uiMenuButton.ts";

const defaultCollapsedButton: ButtonAppearance = { text: "Actions" };

type OpenMenu = {
    side: ScaffoldSide;
    /**
     * Index into the buttons of the side, then into the children of each opened
     * button. Empty when the menu of a collapsed side is open.
     */
    path: ReadonlyArray<number>;
};

type VisibleMenu = OpenMenu & {
    barIndex: number;
    openedButton: ScaffoldButton;
    buttons: ReadonlyArray<ScaffoldButton>;
};

type BarSide = {
    buttons: ReadonlyArray<ScaffoldButton>;
    sizes: ReadonlyArray<UISize>;
    isCollapsed: boolean;
};

type ButtonBar = Record<ScaffoldSide, BarSide>;

type ScaffoldProps = {
    leftButtons?: ReadonlyArray<ScaffoldButton>;
    rightButtons?: ReadonlyArray<ScaffoldButton>;
    collapsedButtons?: CollapsedButtons;
    content?: ComponentDescriptor;
};

/**
 * A bar of buttons along the bottom edge with optional content above it. The
 * left side collapses into a single button when the bar is too narrow, followed
 * by the right side if that is not enough.
 *
 * Only one menu is visible at a time. Opening a button inside a menu replaces
 * the menu with its children, and moves the button itself down to the bar.
 */
export const uiScaffold = createComponent<ScaffoldProps>(
    ({ constraints, measureDescriptor, withState, withEffect, props }) => {
        withEffect(() => {
            log.info("Mounted ui scaffold");
            return () => {
                log.info("Disposed ui scaffold");
            };
        });
        const [openMenu, setOpenMenu] = withState<OpenMenu | null>(null);

        const measureButtons = (
            slot: string,
            buttons: ReadonlyArray<ScaffoldButton>,
        ): UISize[] =>
            buttons.map((button, index) =>
                measureDescriptor(
                    `${slot}-${index}`,
                    uiMenuButton({ appearance: button }),
                    constraints,
                ),
            );

        const buttonChild = (
            button: ScaffoldButton,
            placement: ButtonPlacement,
            menuAfterTap: OpenMenu | null,
        ): PlacedChild => ({
            ...uiMenuButton({
                appearance: button,
                tileCenterX: placement.tileCenterX,
                onTap: tapHandler(button, menuAfterTap, setOpenMenu),
            }),
            offset: placement.offset,
            size: placement.size,
        });

        const sideButtons = {
            left: props.leftButtons ?? [],
            right: props.rightButtons ?? [],
        };
        const fullSide = (side: ScaffoldSide): BarSide => {
            const buttons = sideButtons[side];
            const sizes = measureButtons(`${side}-full`, buttons);
            return { buttons, sizes, isCollapsed: false };
        };
        const collapsedSide = (side: ScaffoldSide): BarSide => {
            const buttons = collapse(
                sideButtons[side],
                props.collapsedButtons?.[side],
            );
            const sizes = measureButtons(`${side}-collapsed`, buttons);
            return { buttons, sizes, isCollapsed: true };
        };
        const bar = chooseBar(
            constraints.width,
            { left: fullSide("left"), right: fullSide("right") },
            { left: collapsedSide("left"), right: collapsedSide("right") },
        );

        const rightStartX = constraints.width - rowWidth(bar.right.sizes);
        const tileCenters: Record<ScaffoldSide, number[]> = {
            left: rowTileCenters(bar.left.sizes, 0),
            right: rowTileCenters(bar.right.sizes, rightStartX),
        };
        const visibleMenu = findVisibleMenu(bar, openMenu);

        const barChildren = (side: ScaffoldSide): PlacedChild[] => {
            const buttons = [...bar[side].buttons];
            if (visibleMenu?.side === side) {
                buttons[visibleMenu.barIndex] = visibleMenu.openedButton;
            }
            const sizes = measureButtons(`${side}-bar`, buttons);
            return buttons.map((button, index) => {
                const placement = placeButton(
                    sizes[index],
                    tileCenters[side][index],
                    constraints.height,
                    constraints.width,
                );
                return buttonChild(
                    button,
                    placement,
                    menuAfterBarTap(visibleMenu, bar, side, index),
                );
            });
        };

        const menuChildren = (menu: VisibleMenu): PlacedChild[] => {
            const { side, path, barIndex, buttons } = menu;
            const placements = placeMenu(
                measureButtons("menu", buttons),
                tileCenters[side][barIndex],
                constraints.height - barHeight(bar),
                constraints.width,
            );
            return buttons.map((button, index) =>
                buttonChild(button, placements[index], {
                    side,
                    path: [...path, index],
                }),
            );
        };

        const contentChild = (content: ComponentDescriptor): PlacedChild => {
            const heightAboveBar =
                constraints.height - barHeight(bar) - buttonSpacing;
            const size = measureDescriptor("content", content, {
                width: constraints.width,
                height: Math.max(0, heightAboveBar),
            });
            return { ...content, offset: { x: 0, y: 0 }, size };
        };

        // Later children draw on top of earlier ones and win taps over them.
        const children: PlacedChild[] = [];
        if (props.content) {
            children.push(contentChild(props.content));
        }
        children.push(...barChildren("left"), ...barChildren("right"));
        if (visibleMenu) {
            children.push(...menuChildren(visibleMenu));
        }

        return {
            children,
            size: { width: constraints.width, height: constraints.height },
        };
    },
    { displayName: "UiScaffold" },
);

function collapse(
    buttons: ReadonlyArray<ScaffoldButton>,
    appearance: ButtonAppearance = defaultCollapsedButton,
): ScaffoldButton[] {
    if (buttons.length === 0) {
        return [];
    }
    return [{ ...appearance, children: buttons }];
}

function chooseBar(
    availableWidth: number,
    full: ButtonBar,
    collapsed: ButtonBar,
): ButtonBar {
    const layout = chooseScaffoldLayout(
        availableWidth,
        {
            full: rowWidth(full.left.sizes),
            collapsed: rowWidth(collapsed.left.sizes),
        },
        {
            full: rowWidth(full.right.sizes),
            collapsed: rowWidth(collapsed.right.sizes),
        },
    );
    switch (layout) {
        case "everythingVisible":
            return full;
        case "leftCollapsed":
            return { left: collapsed.left, right: full.right };
        case "bothCollapsed":
            return collapsed;
    }
}

function barHeight(bar: ButtonBar): number {
    const sizes = [...bar.left.sizes, ...bar.right.sizes];
    return Math.max(0, ...sizes.map((size) => size.height));
}

/**
 * Null when nothing is open, and also when the opened button is gone or has
 * lost its children, as when a worker puts down the item it was holding.
 */
function findVisibleMenu(
    bar: ButtonBar,
    openMenu: OpenMenu | null,
): VisibleMenu | null {
    if (!openMenu) {
        return null;
    }
    const { side, path } = openMenu;
    let barIndex = 0;
    let pathFromBar = path;
    if (!bar[side].isCollapsed) {
        barIndex = path[0];
        pathFromBar = path.slice(1);
    }

    let openedButton: ScaffoldButton | undefined = bar[side].buttons[barIndex];
    for (const index of pathFromBar) {
        openedButton = openedButton?.children?.[index];
    }
    const buttons = openedButton?.children ?? [];
    if (!openedButton || buttons.length === 0) {
        return null;
    }
    return { side, path, barIndex, openedButton, buttons };
}

/** Tapping the bar button of a nested menu goes back one level. */
function menuAfterBarTap(
    visibleMenu: VisibleMenu | null,
    bar: ButtonBar,
    side: ScaffoldSide,
    barIndex: number,
): OpenMenu | null {
    let barButtonPath: number[] = [];
    if (!bar[side].isCollapsed) {
        barButtonPath = [barIndex];
    }

    if (visibleMenu?.side === side && visibleMenu.barIndex === barIndex) {
        if (visibleMenu.path.length === barButtonPath.length) {
            return null;
        }
        return { side, path: visibleMenu.path.slice(0, -1) };
    }
    return { side, path: barButtonPath };
}

function tapHandler(
    button: ScaffoldButton,
    menuAfterTap: OpenMenu | null,
    setOpenMenu: (menu: OpenMenu | null) => void,
): (() => void) | undefined {
    if (button.children && button.children.length > 0) {
        return () => setOpenMenu(menuAfterTap);
    }
    const onClick = button.onClick;
    if (!onClick) {
        return undefined;
    }
    return () => {
        setOpenMenu(null);
        onClick();
    };
}
