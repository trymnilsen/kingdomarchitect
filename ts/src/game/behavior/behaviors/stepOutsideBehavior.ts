import type { Entity } from "../../entity/entity.ts";
import { findBuildingToLeave } from "../grounding.ts";
import type { BehaviorActionData } from "../actions/actionData.ts";
import type { Behavior } from "./behavior.ts";
import { BehaviorName } from "./behaviorName.ts";

/**
 * The lowest of all behaviors. Workers with something to do have already been
 * told to get down by startFromGround.
 */
const STEP_OUTSIDE_UTILITY = 1;

/**
 * For workers who run out of things to do while on top of a building, for
 * example after sleeping or crafting there.
 */
export function createStepOutsideBehavior(): Behavior {
    return {
        name: BehaviorName.StepOutside,

        isValid(entity: Entity): boolean {
            return findBuildingToLeave(entity) !== null;
        },

        utility(_entity: Entity): number {
            return STEP_OUTSIDE_UTILITY;
        },

        expand(_entity: Entity): BehaviorActionData[] {
            return [{ type: "stepOff" }];
        },
    };
}
