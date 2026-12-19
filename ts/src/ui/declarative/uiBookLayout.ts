import { allSides } from "../../common/sides.ts";
import { spriteRefs, type SpriteRef } from "../../asset/sprite.ts";
import { ninePatchBackground } from "../uiBackground.ts";
import { type UISize } from "../uiSize.ts";
import { OpenBookUIBackground } from "../visual/bookBackground.ts";
import {
    createComponent,
    sized,
    type ComponentDescriptor,
    type PlacedChild,
} from "./ui.ts";
import { uiBox } from "./uiBox.ts";
import { uiButton } from "./uiButton.ts";
import { uiImage } from "./uiImage.ts";

export type UIBookLayoutTab = {
    icon: SpriteRef;
    onTap: (index: number) => void;
    isSelected: boolean;
};

export const UIBookLayoutPage = {
    Left: 0,
    Right: 1,
} as const;

export type UIBookLayoutPage =
    (typeof UIBookLayoutPage)[keyof typeof UIBookLayoutPage];

type UiBookLayoutProps = {
    leftPage: ComponentDescriptor;
    rightPage: ComponentDescriptor;
    // The page shown when only one fits.
    activePage: UIBookLayoutPage;
    onActivePageChange: (page: UIBookLayoutPage) => void;
    tabs?: UIBookLayoutTab[];
};

const pageWidth = 300;
const pageHeight = 500;
const bookWidth = pageWidth * 2;
const bookTopMargin = 32;

const bothPagesSideMargin = 44;
const bothPagesMinWidth = bookWidth + bothPagesSideMargin * 2;

// Inset of the page content from the page edge. The book sprite has a thick
// decorative border, so the bottom needs more room than the top or content
// clips into the border (most visible with a scrolling page).
const pageContentTopMargin = 16;
const pageContentBottomMargin = 36;

const leftPageContentInset = 28;
const rightPageContentInset = 16;
const pageContentSize: UISize = {
    width: pageWidth - 40,
    height: pageHeight - pageContentTopMargin - pageContentBottomMargin,
};

const tabsOverhang = 36;
const tabsTopOffset = 60;

/**
 * Shows both pages side by side when the layout is wide enough. On a narrower
 * layout the active page is centred and the other page shows as a strip at the
 * edge. Tapping the strip turns to that page.
 */
export const uiBookLayout = createComponent<UiBookLayoutProps>(
    ({ props, measureDescriptor, constraints }) => {
        const showsBothPages = constraints.width >= bothPagesMinWidth;

        const bookX = bookLeftEdge(
            constraints.width,
            showsBothPages,
            props.activePage,
        );
        const bookY = Math.max(
            bookTopMargin,
            Math.floor((constraints.height - pageHeight) / 2),
        );
        const leftPageX = bookX;
        const rightPageX = bookX + pageWidth;
        const pageContentY = bookY + pageContentTopMargin;

        // A tap on the scrim around the book dismisses the modal. Only a box
        // the size of the book may absorb taps.
        const book = uiBox({
            width: bookWidth,
            height: pageHeight,
            background: new OpenBookUIBackground(),
        });

        const children: PlacedChild[] = [
            {
                ...book,
                offset: { x: bookX, y: bookY },
                size: { width: bookWidth, height: pageHeight },
            },
            {
                ...props.leftPage,
                offset: {
                    x: leftPageX + leftPageContentInset,
                    y: pageContentY,
                },
                size: measureDescriptor(
                    "leftPage",
                    props.leftPage,
                    pageContentSize,
                ),
            },
            {
                ...props.rightPage,
                offset: {
                    x: rightPageX + rightPageContentInset,
                    y: pageContentY,
                },
                size: measureDescriptor(
                    "rightPage",
                    props.rightPage,
                    pageContentSize,
                ),
            },
        ];

        if (props.tabs && props.tabs.length > 0) {
            const tabs = uiBookTabs({ tabs: props.tabs });
            children.push({
                ...tabs,
                offset: { x: bookX - tabsOverhang, y: bookY + tabsTopOffset },
                size: measureDescriptor("tabs", tabs, constraints),
            });
        }

        if (!showsBothPages) {
            let inactivePage: UIBookLayoutPage;
            let inactivePageX: number;
            if (props.activePage === UIBookLayoutPage.Left) {
                inactivePage = UIBookLayoutPage.Right;
                inactivePageX = rightPageX;
            } else {
                inactivePage = UIBookLayoutPage.Left;
                inactivePageX = leftPageX;
            }

            // Must stay the last child. The last child wins the hit test.
            children.push({
                ...inactivePageTapArea({
                    onTap: () => props.onActivePageChange(inactivePage),
                }),
                offset: { x: inactivePageX, y: bookY },
                size: { width: pageWidth, height: pageHeight },
            });
        }

        return {
            size: {
                width: constraints.width,
                height: constraints.height,
            },
            children,
        };
    },
    { displayName: "UiBookLayout" },
);

function bookLeftEdge(
    layoutWidth: number,
    showsBothPages: boolean,
    activePage: UIBookLayoutPage,
): number {
    if (showsBothPages) {
        return Math.floor((layoutWidth - bookWidth) / 2);
    }

    const activePageLeftEdge = Math.floor((layoutWidth - pageWidth) / 2);
    if (activePage === UIBookLayoutPage.Right) {
        return activePageLeftEdge - pageWidth;
    }
    return activePageLeftEdge;
}

const inactivePageTapArea = createComponent<{ onTap: () => void }>(
    ({ props, constraints, withPointerTap }) => {
        withPointerTap(props.onTap);
        return sized(constraints.width, constraints.height);
    },
    { displayName: "UiBookInactivePageTapArea" },
);

const uiBookTabs = createComponent<{ tabs: UIBookLayoutTab[] }>(
    ({ props }) => {
        const tabChildren: PlacedChild[] = [];
        let yOffset = 0;

        props.tabs.forEach((tab, index) => {
            const tabWidth = tab.isSelected ? 56 : 48;
            const tabHeight = 48;

            const tabButton = uiButton({
                width: tabWidth,
                height: tabHeight,
                padding: 8,
                onTap: () => {
                    tab.onTap(index);
                },
                child: uiImage({
                    sprite: tab.icon,
                    width: 32,
                    height: 32,
                }),
                background: ninePatchBackground({
                    sprite: spriteRefs.book_tab,
                    scale: 1,
                    sides: allSides(8),
                }),
            });

            tabChildren.push({
                ...tabButton,
                offset: {
                    x: tab.isSelected ? 0 : 8,
                    y: yOffset,
                },
                size: {
                    width: tabWidth,
                    height: tabHeight,
                },
            });

            yOffset += tabHeight + 4;
        });

        return {
            size: { width: 64, height: yOffset },
            children: tabChildren,
        };
    },
    { displayName: "UiBookTabs" },
);
