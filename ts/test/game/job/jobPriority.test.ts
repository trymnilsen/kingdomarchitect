import assert from "node:assert";
import { describe, it } from "node:test";
import { planksRecipe } from "../../../src/data/crafting/recipes/carpenterRecipes.ts";
import { createJobQueueComponent } from "../../../src/game/component/jobQueueComponent.ts";
import { Entity } from "../../../src/game/entity/entity.ts";
import { createCraftingJob } from "../../../src/game/job/craftingJob.ts";
import {
    findJobsToPrioritise,
    JobPriority,
} from "../../../src/game/job/jobPriority.ts";

describe("findJobsToPrioritise", () => {
    it("finds every job at the building that is not prioritised yet, claimed or not", () => {
        const claimed = createCraftingJob("carpenter", planksRecipe);
        claimed.claimedBy = "crafter";
        const waiting = createCraftingJob("carpenter", planksRecipe);
        const prioritised = createCraftingJob("carpenter", planksRecipe);
        prioritised.priority = JobPriority.Prioritised;
        const elsewhere = createCraftingJob("bowyer", planksRecipe);
        const jobQueue = createJobQueueComponent();
        jobQueue.jobs = [claimed, elsewhere, waiting, prioritised];

        assert.deepStrictEqual(
            findJobsToPrioritise(jobQueue, new Entity("carpenter")),
            [claimed, waiting],
        );
    });
});
