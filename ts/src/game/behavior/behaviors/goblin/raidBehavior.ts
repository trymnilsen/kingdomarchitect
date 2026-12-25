import { isPointAdjacentTo } from "../../../../common/point.ts";
import type { Entity } from "../../../entity/entity.ts";
import type { BehaviorActionData } from "../../actions/actionData.ts";
import type { Behavior } from "../behavior.ts";
import { BehaviorName } from "../behaviorName.ts";
import { RaidingComponentId } from "../../../component/raidingComponent.ts";
import { BuildingComponentId } from "../../../component/buildingComponent.ts";
import { HealthComponentId } from "../../../component/healthComponent.ts";
import { isImpassableStructure } from "../../../component/traversalComponent.ts";
import { queryEntity } from "../../../map/query/queryEntity.ts";
import { queryPath } from "../../../map/query/pathQuery.ts";
import { getPathfindingGraph } from "../../../map/path/getPathfindingGraph.ts";
import { goblinSiegeModifier } from "../../../raid/goblinSiegeModifier.ts";
import { RAID_UTILITY } from "../../../raid/raidConstants.ts";
import {
    findReplacementTarget,
    isLivePlayerBuilding,
} from "../../../raid/goblinRaid.ts";
import { resolveAttackProfile } from "../../../combat/resolveAttackProfile.ts";
import { planAttack } from "../../planners/attackPlanner.ts";
import { AttackTargetKind } from "../../../../data/combat/attackProfileDefinition.ts";

/**
 * RaidBehavior drives a committed raider (a goblin carrying a RaidingComponent)
 * to march on and raze its assigned player building, breaking through any walls
 * in the way. There is no retreat: the behavior stays valid until the goblin
 * dies or no player buildings remain.
 *
 * Sits below engageInCombat (90) so a raider that gets attacked defends itself
 * first and then resumes the siege, and below keepWarm. keepWarm is suppressed
 * for raiders, so a raider never abandons the siege to warm up.
 *
 * Siege movement: expand runs its own A* with the goblinSiegeModifier, which
 * treats destructible structures as traversable at a finite cost. That route
 * reveals the next wall to break. Once it falls the graph invalidates the tile,
 * the next replan is shorter, and the raider chews inward to the target
 *
 * Breach cost and how close the raider gets both come from its own attack
 * profile, so one that is bad at walls prefers to go around them
 */
export function createRaidBehavior(): Behavior {
    return {
        name: BehaviorName.Raid,

        isValid(entity: Entity): boolean {
            const raiding = entity.getEcsComponent(RaidingComponentId);
            if (!raiding) {
                return false;
            }
            const root = entity.getRootEntity();
            if (isLivePlayerBuilding(root, raiding.targetId)) {
                return true;
            }
            // Current target gone, but still valid if any player building remains.
            return findReplacementTarget(root, entity.worldPosition) !== null;
        },

        utility(_entity: Entity): number {
            return RAID_UTILITY;
        },

        expand(entity: Entity): BehaviorActionData[] {
            const raiding = entity.getEcsComponent(RaidingComponentId);
            if (!raiding) {
                return [];
            }
            const root = entity.getRootEntity();

            // Resolve (and if needed re-point) the target.
            let target = isLivePlayerBuilding(root, raiding.targetId)
                ? root.findEntity(raiding.targetId)
                : null;
            if (!target) {
                target = findReplacementTarget(root, entity.worldPosition);
                if (!target) {
                    return [];
                }
                raiding.targetId = target.id;
                entity.invalidateComponent(RaidingComponentId);
            }

            // The thing to attack next is either the first wall on the siege
            // route, or the target itself if the route is clear.
            const obstacle = nextSiegeObstacle(root, entity, target) ?? target;

            return planAttack(entity, {
                kind: AttackTargetKind.Entity,
                id: obstacle.id,
            });
        },
    };
}

/**
 * Returns the first destructible structure standing between the raider and its
 * target along the siege route, or null if the route to the target is clear of
 * walls. The route is planned with the siege modifier so it may pass through
 * walls (at a cost); the first such wall is where the raider stops to attack.
 */
function nextSiegeObstacle(
    root: Entity,
    entity: Entity,
    target: Entity,
): Entity | null {
    const pathfindingGraph = getPathfindingGraph(root);
    if (!pathfindingGraph) {
        return null;
    }

    const { offsetX, offsetY } = pathfindingGraph.graph;
    const structureDamage = resolveAttackProfile(entity).structureDamage;
    const result = queryPath(
        pathfindingGraph,
        entity.worldPosition,
        target.worldPosition,
        {
            weightModifier: goblinSiegeModifier(
                root,
                offsetX,
                offsetY,
                structureDamage,
            ),
            isGoal: (point) => isPointAdjacentTo(point, target.worldPosition),
        },
    );

    for (const point of result.path) {
        for (const occupant of queryEntity(root, point)) {
            if (occupant.id === target.id) {
                continue;
            }
            if (
                isImpassableStructure(occupant) &&
                occupant.hasComponent(BuildingComponentId) &&
                occupant.hasComponent(HealthComponentId)
            ) {
                return occupant;
            }
        }
    }

    return null;
}
