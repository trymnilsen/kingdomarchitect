import { getBehaviorAgent } from "../component/behaviorAgentComponent.ts";
import {
    JobQueueComponentId,
    type JobQueueComponent,
} from "../component/jobQueueComponent.ts";
import { WorkerRole } from "../component/worker/roleComponent.ts";
import { getRoleRank } from "../component/worker/rolePriority.ts";
import { BehaviorName } from "../behavior/behaviors/behaviorName.ts";
import type { Entity } from "../entity/entity.ts";
import { CraftingJobId, type CraftingJob } from "./craftingJob.ts";
import type { Jobs } from "./job.ts";

/**
 * The worker who did the last craft at the building and should do the next one,
 * or null if anyone can take it. They lose it by taking a job somewhere else,
 * going to sleep or losing the Worker role.
 */
export function findActiveCrafter(
    root: Entity,
    buildingId: string,
    jobQueue: JobQueueComponent,
): Entity | null {
    const nextCraft = jobQueue.jobs.find((job) =>
        isCraftAtBuilding(job, buildingId),
    );
    const crafterId = nextCraft?.crafterId;
    if (!crafterId) {
        return null;
    }
    const crafter = root.findEntity(crafterId);
    if (!crafter || getRoleRank(crafter, WorkerRole.Worker) < 0) {
        return null;
    }
    const worksElsewhere = jobQueue.jobs.some(
        (job) =>
            job.claimedBy === crafterId && !isCraftAtBuilding(job, buildingId),
    );
    if (worksElsewhere || !isAvailableToCraft(crafter)) {
        return null;
    }
    return crafter;
}

/**
 * Keep the worker on the rest of the crafts queued at the building. The id is
 * stored on the jobs so that clearing the queue also clears it.
 */
export function assignRemainingCrafts(
    worker: Entity,
    buildingId: string,
): void {
    const queueEntity = worker.getAncestorEntity(JobQueueComponentId);
    if (!queueEntity) {
        return;
    }
    const jobQueue = queueEntity.requireEcsComponent(JobQueueComponentId);
    for (const job of jobQueue.jobs) {
        if (isCraftAtBuilding(job, buildingId)) {
            job.crafterId = worker.id;
        }
    }
    queueEntity.invalidateComponent(JobQueueComponentId);
}

/**
 * Carrying the output to a stockpile counts as crafting. Other things, like
 * sleeping or guard duty, can take a long time and the queue should not wait.
 */
function isAvailableToCraft(crafter: Entity): boolean {
    const behaviorName = getBehaviorAgent(crafter)?.currentBehaviorName;
    return (
        !behaviorName ||
        behaviorName === BehaviorName.PerformJob ||
        behaviorName === BehaviorName.DepositHeld
    );
}

function isCraftAtBuilding(job: Jobs, buildingId: string): job is CraftingJob {
    return job.id === CraftingJobId && job.targetBuilding === buildingId;
}
