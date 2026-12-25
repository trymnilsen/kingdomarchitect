import { adjacentPoints } from "../../common/point.ts";
import { isManningStation } from "../component/stationQuery.ts";
import { isImpassableStructure } from "../component/traversalComponent.ts";
import type { Entity } from "../entity/entity.ts";
import { isTileStandable } from "../map/path/graph/weight.ts";
import { queryEntity } from "../map/query/queryEntity.ts";
import type { BehaviorActionData } from "./actions/actionData.ts";

/**
 * The building the entity is on top of and has to get down from, or null.
 * Guards stay on the station they are manning, otherwise they would keep
 * climbing up and down. Also null when there is no free tile to step down to.
 */
export function findBuildingToLeave(entity: Entity): Entity | null {
    const root = entity.getRootEntity();
    const building = queryEntity(root, entity.worldPosition).find((occupant) =>
        isImpassableStructure(occupant),
    );
    if (!building || isManningStation(entity)) {
        return null;
    }
    const hasRoomBeside = adjacentPoints(entity.worldPosition).some((tile) =>
        isTileStandable(tile, root),
    );
    if (!hasRoomBeside) {
        return null;
    }
    return building;
}

/**
 * Makes an entity get down from a building before it starts on a plan. Most
 * actions only check that the entity is next to the target, and without this a
 * worker would chop a tree from the roof.
 *
 * A plan that is meant to be done on top of the building starts with a stepOnto
 * for it, and is left alone.
 */
export function startFromGround(
    entity: Entity,
    plan: BehaviorActionData[],
): BehaviorActionData[] {
    const opening = plan[0];
    // StepOutsideBehavior has already planned to get down
    if (opening.type === "stepOff") {
        return plan;
    }
    const building = findBuildingToLeave(entity);
    if (!building) {
        return plan;
    }
    if (opening.type === "stepOnto" && opening.targetId === building.id) {
        return plan;
    }
    return [{ type: "stepOff" }, ...plan];
}
