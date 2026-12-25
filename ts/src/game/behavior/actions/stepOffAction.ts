import { adjacentPoints } from "../../../common/point.ts";
import type { Entity } from "../../entity/entity.ts";
import { applyStep } from "../../job/movementHelper.ts";
import { isTileStandable } from "../../map/path/graph/weight.ts";
import { ActionComplete, type ActionResult } from "./action.ts";

/**
 * Step off the building tile the worker is currently standing on, back onto a
 * free adjacent ground tile. The explicit counterpart to {@link StepOntoActionData}.
 *
 * A plain moveTo also walks a worker off a building, since A* never weights the
 * start node, but only when the next destination demands it. After a worker
 * sleeps in a house or operates a facility, the following behaviour can often be
 * satisfied from the building tile itself, because anything that only needs to be
 * *adjacent* to its target counts the building's neighbours as adjacent. Nothing
 * pulls the worker back onto the ground, and they end up working from the
 * rooftop. This action gets them down first.
 *
 * Fails when every adjacent tile is blocked (other units, walls). If it waited
 * instead, a worker who is boxed in could not even sleep.
 */
export type StepOffActionData = {
    type: "stepOff";
};

export function executeStepOffAction(
    _action: StepOffActionData,
    entity: Entity,
    tick: number,
): ActionResult {
    const root = entity.getRootEntity();
    const from = entity.worldPosition;

    const to = adjacentPoints(from).find((tile) => isTileStandable(tile, root));
    if (!to) {
        return { kind: "failed", cause: { type: "noRoute", target: from } };
    }

    applyStep(entity, from, to, tick);

    return ActionComplete;
}
