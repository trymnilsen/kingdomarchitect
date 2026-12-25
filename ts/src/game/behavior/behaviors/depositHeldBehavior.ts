import { isPointAdjacentTo, type Point } from "../../../common/point.ts";
import type { InventoryItem } from "../../../data/inventory/inventoryItem.ts";
import { ChunkMapComponentId } from "../../component/chunkMapComponent.ts";
import {
    HeldItemComponentId,
    isHeldEmpty,
} from "../../component/heldItemComponent.ts";
import { findAcceptingStockpile } from "../../entity/findAcceptingStockpile.ts";
import type { Entity } from "../../entity/entity.ts";
import { findDropPosition } from "../dropItem.ts";
import { findBuildingToLeave } from "../grounding.ts";
import type { BehaviorActionData } from "../actions/actionData.ts";
import type { Behavior } from "./behavior.ts";
import { BehaviorName } from "./behaviorName.ts";

/** Below every duty. Emptying your hands is what happens between duties. */
export const DEPOSIT_HELD_UTILITY = 15;

/**
 * Empties an idle worker's hands so they can take new jobs.
 *
 * Delivers carried items to an accepting stockpile when possible. If no
 * stockpile can take the item (none built yet, full, or filtered out),
 * drops it on a nearby tile to avoid deadlocking the worker in idle.
 */
export function createDepositHeldBehavior(): Behavior {
    return {
        name: BehaviorName.DepositHeld,

        isValid(entity: Entity): boolean {
            const held = entity.getEcsComponent(HeldItemComponentId);
            if (!held || isHeldEmpty(held)) return false;

            const stockpile = findAcceptingStockpile(entity, held.item!.id);
            if (stockpile !== null) return true;

            const root = entity.getRootEntity();
            return (
                resolveDropTarget(root, entity.worldPosition, held.item!) !==
                null
            );
        },

        utility(_entity: Entity): number {
            return DEPOSIT_HELD_UTILITY;
        },

        expand(entity: Entity): BehaviorActionData[] {
            const held = entity.getEcsComponent(HeldItemComponentId);
            if (!held || isHeldEmpty(held)) return [];

            const stockpile = findAcceptingStockpile(entity, held.item!.id);
            if (stockpile) {
                return planDeposit(entity, stockpile);
            }

            const root = entity.getRootEntity();
            const item = held.item!;
            const dropPos = resolveDropTarget(root, entity.worldPosition, item);
            if (!dropPos) {
                return [];
            }

            return [
                {
                    type: "dropHeld",
                    destination: dropPos,
                    reason: `No accepting stockpile available for ${item.name}`,
                },
            ];
        },
    };
}

/**
 * A worker on top of a building can reach a stockpile next to it without getting
 * down. This lets a crafter stay on the building between crafts.
 */
function planDeposit(entity: Entity, stockpile: Entity): BehaviorActionData[] {
    const deposit: BehaviorActionData = {
        type: "depositToStockpile",
        stockpileId: stockpile.id,
    };
    if (!isPointAdjacentTo(stockpile.worldPosition, entity.worldPosition)) {
        return [deposit];
    }
    const building = findBuildingToLeave(entity);
    if (!building) {
        return [deposit];
    }
    return [{ type: "stepOnto", targetId: building.id }, deposit];
}

/**
 * Resolve where a fallback drop should land. When the root entity carries a
 * chunk map (real gameplay and spatial test worlds), searches for the nearest
 * legal, walkable, unblocked tile. In minimal unit test setups without a chunk map,
 * falls back to the worker's current position.
 */
function resolveDropTarget(
    root: Entity,
    workerPosition: Point,
    item: InventoryItem,
): Point | null {
    if (root.hasComponent(ChunkMapComponentId)) {
        return findDropPosition(root, workerPosition, item);
    }
    return workerPosition;
}
