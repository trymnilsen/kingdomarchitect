import type { Entity } from "../../entity/entity.ts";
import {
    createDayComponent,
    DayComponentId,
} from "../../component/dayComponent.ts";
import { BehaviorAgentComponentId } from "../../component/behaviorAgentComponent.ts";
import { PlayerUnitComponentId } from "../../component/playerUnitComponent.ts";
import { kingdomScore } from "../../raid/kingdomScore.ts";
import {
    statusbarTextStyle,
    type TextStyle,
} from "../../../rendering/text/textStyle.ts";
import { TextBounds } from "../../../rendering/text/textBounds.ts";
import {
    createComponent,
    type PlacedChild,
} from "../../../ui/declarative/ui.ts";
import { uiBox } from "../../../ui/declarative/uiBox.ts";
import { uiText } from "../../../ui/declarative/uiText.ts";
import { colorBackground } from "../../../ui/uiBackground.ts";
import { fillUiSize } from "../../../ui/uiSize.ts";
import {
    chooseStatusBarWording,
    type StatusBarValues,
    type StatusBarWording,
} from "./statusBarWording.ts";

const BAR_HEIGHT = 36;
const PADDING_X = 12;
const BAR_FILL = "rgba(30, 30, 30, 1)";
const IDLE_HIGHLIGHT = "#f0a040";

const idleTextStyle = { ...statusbarTextStyle, color: IDLE_HIGHLIGHT };

type UiStatusBarProps = {
    root: Entity;
    key?: string | number;
};

/**
 * The top HUD strip showing phase, current day, kingdom score, and population.
 * Reads DayComponent from the root and queries player units and buildings for
 * the counts on each render.
 */
export const uiStatusBar = createComponent<UiStatusBarProps>(
    ({ props, constraints, measureText }) => {
        const wording = chooseStatusBarWording(
            readStatusBarValues(props.root),
            constraints.width - PADDING_X * 2,
            (text) => measureText(text, statusbarTextStyle).width,
        );

        return uiBox({
            width: fillUiSize,
            height: BAR_HEIGHT,
            background: colorBackground(BAR_FILL),
            child: statusBarTexts({ wording }),
        });
    },
    { displayName: "UiStatusBar" },
);

const statusBarTexts = createComponent<{ wording: StatusBarWording }>(
    ({ props, constraints, measureText }) => {
        const { time, kingdom, idle } = props.wording;

        // Browsers place the letters at different heights inside the font's box.
        const capital = measureText(
            "M",
            statusbarTextStyle,
            TextBounds.Letters,
        );
        const y = (constraints.height - capital.height) / 2 - capital.y;

        const placeText = (
            content: string,
            textStyle: TextStyle,
            x: number,
        ): PlacedChild => ({
            ...uiText({ content, textStyle }),
            offset: { x, y },
            size: measureText(content, textStyle),
        });

        const children = [placeText(time, statusbarTextStyle, PADDING_X)];
        let rightX = constraints.width - PADDING_X;
        if (idle) {
            rightX -= measureText(idle, idleTextStyle).width;
            children.push(placeText(idle, idleTextStyle, rightX));
        }
        rightX -= measureText(kingdom, statusbarTextStyle).width;
        children.push(placeText(kingdom, statusbarTextStyle, rightX));

        return {
            children,
            size: { width: constraints.width, height: constraints.height },
        };
    },
    { displayName: "StatusBarTexts" },
);

function readStatusBarValues(root: Entity): StatusBarValues {
    const day = root.getEcsComponent(DayComponentId) ?? createDayComponent();
    const { total, idle } = countPopulation(root);
    return {
        phase: day.phase,
        day: day.currentDay,
        score: kingdomScore(root),
        population: total,
        idle,
    };
}

function countPopulation(root: Entity): { total: number; idle: number } {
    const playerUnits = root.queryComponents(PlayerUnitComponentId);
    let idle = 0;

    for (const [entity] of playerUnits) {
        const agent = entity.getEcsComponent(BehaviorAgentComponentId);
        if (agent && agent.currentBehaviorName === null) {
            idle += 1;
        }
    }

    return { total: playerUnits.size, idle };
}
