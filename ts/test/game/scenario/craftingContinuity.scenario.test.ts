import assert from "node:assert";
import { describe, it } from "node:test";
import { ScenarioHarness } from "./scenarioHarness.ts";
import type { Entity } from "../../../src/game/entity/entity.ts";
import { pointEquals, type Point } from "../../../src/common/point.ts";
import {
    addInventoryItem,
    InventoryComponentId,
} from "../../../src/game/component/inventoryComponent.ts";
import { JobQueueComponentId } from "../../../src/game/component/jobQueueComponent.ts";
import {
    OutputPolicy,
    OutputPolicyComponentId,
} from "../../../src/game/component/outputPolicyComponent.ts";
import { carpenter } from "../../../src/data/building/wood/carpenter.ts";
import { planksRecipe } from "../../../src/data/crafting/recipes/carpenterRecipes.ts";
import { woodResourceItem } from "../../../src/data/inventory/items/resources.ts";
import { EnergyComponentId } from "../../../src/game/component/energyComponent.ts";
import {
    CraftingJobId,
    createCraftingJob,
} from "../../../src/game/job/craftingJob.ts";
import { JobPriority } from "../../../src/game/job/jobPriority.ts";
import { getJobForWorker } from "../../../src/game/job/jobQuery.ts";
import { MoveToJob } from "../../../src/game/job/moveToPointJob.ts";

const CARPENTER: Point = { x: 14, y: 12 };
const CRAFTS = 3;
const WOOD_NEEDED = planksRecipe.inputs[0].amount * CRAFTS;
const PLANKS_MADE = planksRecipe.outputs[0].amount * CRAFTS;

/** A carpenter with three planks crafts queued and a crafter beside it. */
function carpentersYard(): {
    harness: ScenarioHarness;
    building: Entity;
    crafter: Entity;
} {
    const harness = new ScenarioHarness();
    const building = harness.addCraftingBuilding(
        "carpenter",
        CARPENTER,
        carpenter,
    );
    const crafter = harness.addWorker("crafter", { x: 13, y: 12 });
    for (let i = 0; i < CRAFTS; i++) {
        harness.queueJob(createCraftingJob(building.id, planksRecipe));
    }
    return { harness, building, crafter };
}

function stockWood(entity: Entity): void {
    addInventoryItem(
        entity.requireEcsComponent(InventoryComponentId),
        woodResourceItem,
        WOOD_NEEDED,
    );
}

/** The crafter has finished one craft and has not yet picked its next job. */
function yardAfterFirstCraft(): ReturnType<typeof carpentersYard> {
    const yard = carpentersYard();
    const { harness, building } = yard;
    building.requireEcsComponent(OutputPolicyComponentId).policy =
        OutputPolicy.Drop;
    stockWood(building);
    const queue = harness.root.requireEcsComponent(JobQueueComponentId);
    harness.tickUntil(() => queue.jobs.length < CRAFTS, 30);
    return yard;
}

/** Tick until `done` and return every worker who claimed one of the crafts. */
function claimantsUntil(
    harness: ScenarioHarness,
    done: () => boolean,
    maxTicks: number,
): string[] {
    const queue = harness.root.requireEcsComponent(JobQueueComponentId);
    const claimants = new Set<string>();
    harness.tickUntil(() => {
        for (const job of queue.jobs) {
            if (job.claimedBy !== undefined) {
                claimants.add(job.claimedBy);
            }
        }
        return done();
    }, maxTicks);
    return [...claimants];
}

/**
 * Every tile the crafter stood on away from the carpenter, from first stepping
 * onto the building until `done`.
 */
function tilesSteppedOffTo(
    harness: ScenarioHarness,
    crafter: Entity,
    done: () => boolean,
    maxTicks: number,
): Point[] {
    harness.tickUntil(() => pointEquals(crafter.worldPosition, CARPENTER), 20);
    const visited: Point[] = [];
    harness.tickUntil(() => {
        visited.push({ ...crafter.worldPosition });
        return done();
    }, maxTicks);
    return visited.filter((tile) => !pointEquals(tile, CARPENTER));
}

describe("crafting continuity scenario tests", () => {
    it("keeps the same worker crafting while another worker is free", () => {
        const { harness, building } = carpentersYard();
        building.requireEcsComponent(OutputPolicyComponentId).policy =
            OutputPolicy.Drop;
        stockWood(building);
        harness.addWorker("helper", { x: 14, y: 16 });
        const queue = harness.root.requireEcsComponent(JobQueueComponentId);

        const claimants = claimantsUntil(
            harness,
            () => queue.jobs.length === 0,
            60,
        );

        assert.strictEqual(queue.jobs.length, 0, "every craft was finished");
        assert.deepStrictEqual(claimants, ["crafter"]);
    });

    it("fetches from and delivers to an adjacent stockpile without stepping off", () => {
        const { harness, crafter } = carpentersYard();
        const stockpile = harness.addStockpile("stockpile", { x: 15, y: 12 });
        stockWood(stockpile);

        const tiles = tilesSteppedOffTo(
            harness,
            crafter,
            () => harness.getItemCount(stockpile, "planks") >= PLANKS_MADE,
            80,
        );

        assert.strictEqual(
            harness.getItemCount(stockpile, "planks"),
            PLANKS_MADE,
        );
        assert.strictEqual(harness.getItemCount(stockpile, "wood"), 0);
        assert.deepStrictEqual(tiles, [], "tiles the crafter stepped off to");
    });

    it("stays on the building between crafts when the output is dropped", () => {
        const { harness, building, crafter } = carpentersYard();
        building.requireEcsComponent(OutputPolicyComponentId).policy =
            OutputPolicy.Drop;
        stockWood(building);
        const queue = harness.root.requireEcsComponent(JobQueueComponentId);

        const tiles = tilesSteppedOffTo(
            harness,
            crafter,
            () => queue.jobs.length === 0,
            60,
        );

        assert.strictEqual(queue.jobs.length, 0, "every craft was finished");
        assert.deepStrictEqual(tiles, [], "tiles the crafter stepped off to");
    });

    it("leaves the next craft to a crafter hauling to a distant stockpile", () => {
        const { harness, building } = carpentersYard();
        stockWood(building);
        const stockpile = harness.addStockpile("stockpile", { x: 20, y: 12 });
        harness.addWorker("helper", { x: 14, y: 16 });

        const claimants = claimantsUntil(
            harness,
            () => harness.getItemCount(stockpile, "planks") >= PLANKS_MADE,
            100,
        );

        assert.strictEqual(
            harness.getItemCount(stockpile, "planks"),
            PLANKS_MADE,
        );
        assert.deepStrictEqual(claimants, ["crafter"]);
    });

    it("goes back to its crafts past an ordinary job that is nearer", () => {
        const { harness, crafter } = yardAfterFirstCraft();
        crafter.worldPosition = { x: 10, y: 12 };
        harness.queueJob(MoveToJob(crafter, { x: 9, y: 12 }));

        harness.tickUntil(() => getJobForWorker(crafter) !== null, 10);

        assert.strictEqual(getJobForWorker(crafter)?.id, CraftingJobId);
    });

    it("hands the crafts over when a prioritised job takes the crafter away", () => {
        const { harness, crafter } = yardAfterFirstCraft();
        const helper = harness.addWorker("helper", { x: 14, y: 16 });
        const errand = MoveToJob(crafter, { x: 38, y: 30 });
        errand.priority = JobPriority.Prioritised;
        harness.queueJob(errand);

        harness.tickUntil(() => getJobForWorker(helper) !== null, 10);

        assert.strictEqual(getJobForWorker(crafter), errand);
        assert.strictEqual(getJobForWorker(helper)?.id, CraftingJobId);
    });

    it("hands the crafts over when the crafter goes to sleep between them", () => {
        const { harness, crafter } = yardAfterFirstCraft();
        const helper = harness.addWorker("helper", { x: 14, y: 16 });
        const energy = crafter.requireEcsComponent(EnergyComponentId);
        energy.energy = energy.maxEnergy * 0.05;

        harness.tickUntil(() => getJobForWorker(helper) !== null, 10);

        assert.strictEqual(getJobForWorker(helper)?.id, CraftingJobId);
        assert.strictEqual(getJobForWorker(crafter), null);
    });
});
