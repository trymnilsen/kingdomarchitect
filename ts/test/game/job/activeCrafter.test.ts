import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { planksRecipe } from "../../../src/data/crafting/recipes/carpenterRecipes.ts";
import { ClearBuildingJobsCommand } from "../../../src/server/message/command/clearBuildingJobsCommand.ts";
import { createBehaviorAgentComponent } from "../../../src/game/component/behaviorAgentComponent.ts";
import {
    addJob,
    JobQueueComponentId,
    type JobQueueComponent,
} from "../../../src/game/component/jobQueueComponent.ts";
import { createRoleComponent } from "../../../src/game/component/worker/roleComponent.ts";
import { Entity } from "../../../src/game/entity/entity.ts";
import {
    assignRemainingCrafts,
    findActiveCrafter,
} from "../../../src/game/job/activeCrafter.ts";
import {
    CraftingJobId,
    createCraftingJob,
} from "../../../src/game/job/craftingJob.ts";
import { playerKingdomPrefab } from "../../../src/game/prefab/playerKingdomPrefab.ts";
import { clearBuildingJobs } from "../../../src/game/system/command/buildingCommands.ts";

describe("findActiveCrafter", () => {
    let root: Entity;
    let crafter: Entity;
    let jobQueue: JobQueueComponent;

    function queueCraft(): void {
        addJob(jobQueue, createCraftingJob("carpenter", planksRecipe));
    }

    beforeEach(() => {
        root = new Entity("root");
        const kingdom = playerKingdomPrefab();
        root.addChild(kingdom);
        kingdom.addChild(new Entity("carpenter"));
        crafter = new Entity("crafter");
        crafter.setEcsComponent(createRoleComponent());
        crafter.setEcsComponent(createBehaviorAgentComponent());
        kingdom.addChild(crafter);
        jobQueue = kingdom.requireEcsComponent(JobQueueComponentId);
        queueCraft();
        assignRemainingCrafts(crafter, "carpenter");
    });

    it("forgets the crafter when the player clears the queue", () => {
        assert.strictEqual(
            findActiveCrafter(root, "carpenter", jobQueue),
            crafter,
        );

        clearBuildingJobs(
            root,
            ClearBuildingJobsCommand(CraftingJobId, "carpenter"),
        );
        queueCraft();

        assert.strictEqual(
            findActiveCrafter(root, "carpenter", jobQueue),
            null,
        );
    });
});
