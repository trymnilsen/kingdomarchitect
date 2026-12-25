import { log } from "../../../common/logging/logger.ts";
import type { PrioritiseJobCommand } from "../../../server/message/command/prioritiseJobCommand.ts";
import type { QueueJobCommand } from "../../../server/message/command/queueJobCommand.ts";
import {
    addJob,
    JobQueueComponentId,
} from "../../component/jobQueueComponent.ts";
import { findPlayerKingdom } from "../../component/playerKingdomComponent.ts";
import type { Entity } from "../../entity/entity.ts";
import { findJobsToPrioritise, JobPriority } from "../../job/jobPriority.ts";

/**
 * Handlers that add jobs to the player kingdom's queue or prioritise them.
 */
export function queueJob(root: Entity, command: QueueJobCommand) {
    const playerKingdom = findPlayerKingdom(root);
    if (!playerKingdom) {
        log.error("Player kingdom not found for job queue");
        return;
    }
    const jobQueue = playerKingdom.requireEcsComponent(JobQueueComponentId);
    addJob(jobQueue, command.job);

    // No explicit worker notification: idle workers re-select every tick, so
    // they pick up the newly queued job on their own next tick.
    playerKingdom.invalidateComponent(JobQueueComponentId);
}

export function prioritiseJob(root: Entity, command: PrioritiseJobCommand) {
    const playerKingdom = findPlayerKingdom(root);
    if (!playerKingdom) {
        log.error("Player kingdom not found, cannot prioritise job");
        return;
    }

    const entity = root.findEntity(command.entityId);
    if (!entity) {
        log.warn("Entity not found for PrioritiseJob", {
            entityId: command.entityId,
        });
        return;
    }

    const jobQueue = playerKingdom.requireEcsComponent(JobQueueComponentId);

    // Searching only the player kingdom's own queue is itself the ownership
    // check: a job here is the player's work. Resources sit on world chunks
    // rather than under the kingdom, so an ancestor-based check would wrongly
    // reject chop and mine jobs.
    const jobs = findJobsToPrioritise(jobQueue, entity);
    if (jobs.length === 0) {
        return;
    }
    for (const job of jobs) {
        job.priority = JobPriority.Prioritised;
    }
    playerKingdom.invalidateComponent(JobQueueComponentId);
}
