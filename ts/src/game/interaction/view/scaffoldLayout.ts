import type { Point } from "../../../common/point.ts";
import type { UISize } from "../../../ui/uiSize.ts";

export const buttonSpacing = 8;

type ScaffoldLayout = "everythingVisible" | "leftCollapsed" | "bothCollapsed";

type SideWidths = {
    full: number;
    collapsed: number;
};

export function chooseScaffoldLayout(
    availableWidth: number,
    left: SideWidths,
    right: SideWidths,
): ScaffoldLayout {
    if (fitsSideBySide(left.full, right.full, availableWidth)) {
        return "everythingVisible";
    }
    if (fitsSideBySide(left.collapsed, right.full, availableWidth)) {
        return "leftCollapsed";
    }
    return "bothCollapsed";
}

function fitsSideBySide(
    leftWidth: number,
    rightWidth: number,
    availableWidth: number,
): boolean {
    let gap = 0;
    if (leftWidth > 0 && rightWidth > 0) {
        gap = buttonSpacing;
    }
    return leftWidth + gap + rightWidth <= availableWidth;
}

export function rowWidth(sizes: ReadonlyArray<UISize>): number {
    let total = 0;
    for (const size of sizes) {
        if (total > 0) {
            total += buttonSpacing;
        }
        total += size.width;
    }
    return total;
}

export function rowTileCenters(
    sizes: ReadonlyArray<UISize>,
    startX: number,
): number[] {
    let x = startX;
    return sizes.map((size) => {
        const centerX = x + size.width / 2;
        x += size.width + buttonSpacing;
        return centerX;
    });
}

export type ButtonPlacement = {
    offset: Point;
    size: UISize;
    /** Relative to the left edge of the button. */
    tileCenterX: number;
};

/**
 * Places a button with its icon tile centered on `centerX`. The label shifts
 * sideways when it would otherwise cross the edge of the screen.
 */
export function placeButton(
    size: UISize,
    centerX: number,
    bottomY: number,
    screenWidth: number,
): ButtonPlacement {
    const x = keepOnScreen(centerX - size.width / 2, size.width, screenWidth);
    return {
        offset: { x, y: bottomY - size.height },
        size,
        tileCenterX: centerX - x,
    };
}

/**
 * Stacks a menu upward with its icon tiles centered on `centerX`. Buttons that
 * do not fit below the top of the screen go in another column.
 */
export function placeMenu(
    sizes: ReadonlyArray<UISize>,
    centerX: number,
    bottomY: number,
    screenWidth: number,
): ButtonPlacement[] {
    const columns = splitIntoColumns(sizes, bottomY);
    const centers = columnCenters(
        columns.map(widestButton),
        centerX,
        screenWidth,
    );
    return columns.flatMap((column, index) =>
        placeColumn(column, centers[index], bottomY, screenWidth),
    );
}

/** Columns after the first are added toward the middle of the screen. */
function columnCenters(
    widths: ReadonlyArray<number>,
    firstCenterX: number,
    screenWidth: number,
): number[] {
    const growsRight = firstCenterX < screenWidth / 2;
    const centers = [firstCenterX];
    let columnX = keepOnScreen(
        firstCenterX - widths[0] / 2,
        widths[0],
        screenWidth,
    );
    for (let index = 1; index < widths.length; index++) {
        if (growsRight) {
            columnX += widths[index - 1] + buttonSpacing;
        } else {
            columnX -= widths[index] + buttonSpacing;
        }
        centers.push(columnX + widths[index] / 2);
    }
    return centers;
}

function keepOnScreen(x: number, width: number, screenWidth: number): number {
    return Math.max(0, Math.min(x, screenWidth - width));
}

function splitIntoColumns(
    sizes: ReadonlyArray<UISize>,
    availableHeight: number,
): UISize[][] {
    const columns: UISize[][] = [];
    let remainingHeight = 0;
    for (const size of sizes) {
        const neededHeight = size.height + buttonSpacing;
        if (columns.length === 0 || neededHeight > remainingHeight) {
            columns.push([]);
            remainingHeight = availableHeight;
        }
        columns[columns.length - 1].push(size);
        remainingHeight -= neededHeight;
    }
    return columns;
}

function widestButton(sizes: ReadonlyArray<UISize>): number {
    return Math.max(...sizes.map((size) => size.width));
}

function placeColumn(
    sizes: ReadonlyArray<UISize>,
    centerX: number,
    bottomY: number,
    screenWidth: number,
): ButtonPlacement[] {
    let buttonBottomY = bottomY;
    return sizes.map((size) => {
        buttonBottomY -= buttonSpacing;
        const placement = placeButton(
            size,
            centerX,
            buttonBottomY,
            screenWidth,
        );
        buttonBottomY -= size.height;
        return placement;
    });
}
