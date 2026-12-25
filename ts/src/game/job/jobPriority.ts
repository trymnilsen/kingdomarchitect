import type { Entity } from "../entity/entity.ts";
import type { JobQueueComponent } from "../component/jobQueueComponent.ts";
import { findActiveCrafter } from "./activeCrafter.ts";
import { CraftingJobId } from "./craftingJob.ts";
import { isTargetOfJob, type Jobs } from "./job.ts";

/**
 * Workers take the job with the highest priority. Distance and queue position
 * only matter between jobs with the same priority.
 */
export const JobPriority = {
    Normal: 0,
    /** The next craft at a building, for the worker who did the last one */
    ContinuedCraft: 10,
    /** Set by the player */
    Prioritised: 20,
} as const;

export function getJobPriority(
    root: Entity,
    worker: Entity,
    job: Jobs,
    jobQueue: JobQueueComponent,
): number {
    const priority = job.priority ?? JobPriority.Normal;
    if (job.id !== CraftingJobId) {
        return priority;
    }
    const crafter = findActiveCrafter(root, job.targetBuilding, jobQueue);
    if (crafter?.id === worker.id) {
        return Math.max(priority, JobPriority.ContinuedCraft);
    }
    return priority;
}

/**
 * Includes jobs that someone is working on. If they give the job up, it should
 * still be prioritised for the next worker.
 */
export function findJobsToPrioritise(
    jobQueue: JobQueueComponent,
    entity: Entity,
): Jobs[] {
    return jobQueue.jobs.filter(
        (job) =>
            isTargetOfJob(job, entity) &&
            job.priority !== JobPriority.Prioritised,
    );
}
