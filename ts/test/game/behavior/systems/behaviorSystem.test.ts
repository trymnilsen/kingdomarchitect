import { createChunkMapComponent } from "../../../../src/game/component/chunkMapComponent.ts";
import assert from "node:assert";
import { describe, it } from "node:test";
import { Entity } from "../../../../src/game/entity/entity.ts";
import {
    createBehaviorAgentComponent,
    BehaviorAgentComponentId,
} from "../../../../src/game/component/behaviorAgentComponent.ts";
import {
    createJobQueueComponent,
    JobQueueComponentId,
} from "../../../../src/game/component/jobQueueComponent.ts";
import { createBehaviorSystem } from "../../../../src/game/behavior/systems/behaviorSystem.ts";
import type { Behavior } from "../../../../src/game/behavior/behaviors/behavior.ts";
import { BehaviorName } from "../../../../src/game/behavior/behaviors/behaviorName.ts";
import type { BehaviorActionData } from "../../../../src/game/behavior/actions/actionData.ts";
import { createPerformJobBehavior } from "../../../../src/game/behavior/behaviors/performJobBehavior.ts";
import { planBuildBuilding } from "../../../../src/game/job/planner/buildBuildingPlanner.ts";
import { InvalidationTracker } from "../behaviorTestHelpers.ts";
import {
    ROLE_RANK_STEP,
    TOP_ROLE_UTILITY,
} from "../../../../src/game/component/worker/rolePriority.ts";

/**
 * Create a mock behavior for testing
 */
function createMockBehavior(
    name: BehaviorName,
    options: {
        isValid?: boolean;
        utility?: number;
        actions?: BehaviorActionData[];
    } = {},
): Behavior {
    return {
        name,
        isValid: () => options.isValid ?? true,
        utility: () => options.utility ?? 50,
        expand: () => options.actions ?? [],
    };
}

function createTestScene(): { root: Entity; worker: Entity } {
    const root = new Entity("root");
    root.setEcsComponent(createChunkMapComponent());
    const worker = new Entity("worker");

    worker.worldPosition = { x: 10, y: 8 };
    worker.setEcsComponent(createBehaviorAgentComponent());

    root.setEcsComponent(createJobQueueComponent());
    root.addChild(worker);

    return { root, worker };
}

describe("BehaviorSystem", () => {
    describe("action failure handling", () => {
        it("clears action queue on failure", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            // Queue an action that will fail (collectItems on nonexistent entity)
            agent.actionQueue = [
                {
                    type: "collectItems",
                    entityId: "nonexistent",
                    itemId: "wood",
                },
                { type: "wait", until: 100 },
            ];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            agent.pendingReplan = undefined;

            const system = createBehaviorSystem(() => []);
            system.onUpdate!(root, 1);

            // Queue should be cleared
            assert.strictEqual(agent.actionQueue.length, 0);
        });

        it("triggers replan on failure", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            agent.actionQueue = [
                {
                    type: "collectItems",
                    entityId: "nonexistent",
                    itemId: "wood",
                },
            ];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            agent.pendingReplan = undefined;

            const system = createBehaviorSystem(() => []);
            system.onUpdate!(root, 1);

            // Failure causes immediate replan same-tick. With no behaviors, currentBehaviorName is cleared
            assert.strictEqual(agent.currentBehaviorName, null);
        });

        it("releases a claimed job when a performJob action fails", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;
            const jobQueue = root.getEcsComponent(JobQueueComponentId)!;
            jobQueue.jobs = [
                {
                    id: "collectItem",
                    entityId: "chest",
                    itemId: "wood",
                    claimedBy: "worker",
                },
            ];

            agent.actionQueue = [
                {
                    type: "collectItems",
                    entityId: "nonexistent",
                    itemId: "wood",
                },
            ];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            agent.pendingReplan = undefined;

            const performJob = createPerformJobBehavior(planBuildBuilding);
            const system = createBehaviorSystem(() => [performJob]);
            system.onUpdate!(root, 1);

            assert.strictEqual(jobQueue.jobs[0].claimedBy, undefined);
        });
    });

    describe("behavior selection", () => {
        it("selects highest utility behavior", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const lowBehavior = createMockBehavior(BehaviorName.Restock, {
                utility: 30,
                actions: [{ type: "wait", until: 100 }],
            });
            const highBehavior = createMockBehavior(
                BehaviorName.EngageInCombat,
                {
                    utility: 80,
                    actions: [{ type: "wait", until: 100 }],
                },
            );
            const medBehavior = createMockBehavior(BehaviorName.PerformJob, {
                utility: 50,
                actions: [{ type: "wait", until: 100 }],
            });

            const system = createBehaviorSystem(() => [
                lowBehavior,
                highBehavior,
                medBehavior,
            ]);
            system.onUpdate!(root, 1);

            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.EngageInCombat,
            );
        });

        it("filters out invalid behaviors", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const invalidBehavior = createMockBehavior(BehaviorName.Sleep, {
                isValid: false,
                utility: 100,
                actions: [{ type: "wait", until: 100 }],
            });
            const validBehavior = createMockBehavior(BehaviorName.PerformJob, {
                isValid: true,
                utility: 50,
                actions: [{ type: "wait", until: 100 }],
            });

            const system = createBehaviorSystem(() => [
                invalidBehavior,
                validBehavior,
            ]);
            system.onUpdate!(root, 1);

            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.PerformJob,
            );
        });

        it("enters idle state when no valid behaviors", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const invalidBehavior = createMockBehavior(BehaviorName.Sleep, {
                isValid: false,
            });

            const system = createBehaviorSystem(() => [invalidBehavior]);
            system.onUpdate!(root, 1);

            assert.strictEqual(agent.currentBehaviorName, null);
            assert.strictEqual(agent.actionQueue.length, 0);
            // Invariant relied on by displacement: a settled (idle) worker has
            // pendingReplan cleared, so it classifies as displaceable rather than
            // transient. If this ever regresses, settled workers would silently become
            // un-shoveable (everyone would wait for them forever).
            assert.strictEqual(agent.pendingReplan, undefined);
        });
    });

    describe("replan threshold (hysteresis)", () => {
        it("does not switch to slightly higher utility behavior", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const currentBehavior = createMockBehavior(
                BehaviorName.PerformJob,
                {
                    utility: 50,
                    actions: [{ type: "wait", until: 100 }],
                },
            );
            const slightlyBetter = createMockBehavior(BehaviorName.Haul, {
                utility: 52, // Only 2 higher, below threshold of 5
                actions: [{ type: "wait", until: 200 }],
            });

            // Force a replan and mark "current" as the behavior to favor. With the
            // +5 hysteresis bonus it scores 55 vs slightlyBetter's 52, so it holds.
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.actionQueue = [];
            agent.pendingReplan = { kind: "replan" };

            const system = createBehaviorSystem(() => [
                currentBehavior,
                slightlyBetter,
            ]);
            system.onUpdate!(root, 1);

            // Should stay with current behavior
            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.PerformJob,
            );
        });

        it("still prefers a higher-ranked role after finishing a lower-ranked one", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            // One rank apart is the closest two roles get, so the tightest case.
            const preferred = createMockBehavior(BehaviorName.PerformJob, {
                utility: TOP_ROLE_UTILITY,
                actions: [{ type: "wait", until: 100 }],
            });
            const justFinished = createMockBehavior(BehaviorName.Haul, {
                utility: TOP_ROLE_UTILITY - ROLE_RANK_STEP,
                actions: [{ type: "wait", until: 200 }],
            });

            agent.hysteresis = { behaviorName: BehaviorName.Haul };
            agent.actionQueue = [];
            agent.pendingReplan = { kind: "replan" };

            const system = createBehaviorSystem(() => [
                preferred,
                justFinished,
            ]);
            system.onUpdate!(root, 1);

            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.PerformJob,
            );
        });

        it("switches to significantly higher utility behavior", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const currentBehavior = createMockBehavior(
                BehaviorName.PerformJob,
                {
                    utility: 50,
                    actions: [{ type: "wait", until: 100 }],
                },
            );
            const muchBetter = createMockBehavior(BehaviorName.EngageInCombat, {
                utility: 60, // 10 higher, above threshold of 5
                actions: [{ type: "wait", until: 200 }],
            });

            // Favor "current" via hysteresis. Even with the +5 bonus it scores 55,
            // below muchBetter's 60, so the planner should switch.
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.actionQueue = [];
            agent.pendingReplan = { kind: "replan" };

            const system = createBehaviorSystem(() => [
                currentBehavior,
                muchBetter,
            ]);
            system.onUpdate!(root, 1);

            // Should switch to better behavior
            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.EngageInCombat,
            );
        });

        it("retains hysteresis when a plan completes, so the finished behavior is still favored", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            // "haul" is the running behavior. A slightly stronger "other" exists.
            const haul = createMockBehavior(BehaviorName.Haul, {
                utility: 50,
                actions: [{ type: "wait", until: 200 }],
            });
            const other = createMockBehavior(BehaviorName.PerformJob, {
                utility: 53, // higher raw utility, but below haul's +5 bonus
                actions: [{ type: "wait", until: 200 }],
            });

            // Running haul with a single action that completes immediately. No
            // pending replan, so this tick just executes-and-completes the action.
            agent.currentBehaviorName = BehaviorName.Haul;
            agent.hysteresis = { behaviorName: BehaviorName.Haul };
            agent.actionQueue = [{ type: "wait", until: 0 }];
            agent.pendingReplan = undefined;

            const system = createBehaviorSystem(() => [haul, other]);

            // Tick 1: action completes, queue empties. Display state is cleared
            // (no stale behavior name), but the hysteresis memory survives.
            system.onUpdate!(root, 1);
            assert.strictEqual(agent.currentBehaviorName, null);
            assert.strictEqual(agent.actionQueue.length, 0);
            assert.deepStrictEqual(agent.hysteresis, {
                behaviorName: BehaviorName.Haul,
            });

            // Tick 2: replan runs. haul (50 + 5 bonus = 55) beats other (53),
            // proving the bonus survived completion.
            system.onUpdate!(root, 2);
            assert.strictEqual(agent.currentBehaviorName, BehaviorName.Haul);
        });

        it("clears hysteresis on failure, dropping the bonus", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            // An action that fails (collectItems on a nonexistent entity).
            agent.actionQueue = [
                {
                    type: "collectItems",
                    entityId: "nonexistent",
                    itemId: "wood",
                },
            ];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.pendingReplan = undefined;

            const system = createBehaviorSystem(() => []);
            system.onUpdate!(root, 1);

            // Abnormal termination forgets the favored behavior entirely.
            assert.strictEqual(agent.hysteresis, null);
            assert.strictEqual(agent.currentBehaviorName, null);
        });
    });

    describe("queue replacement on selection", () => {
        it("fully replaces the queue when a different behavior is selected", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const headAction: BehaviorActionData = { type: "wait", until: 100 };
            agent.actionQueue = [headAction];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            // behaviorA was the last selection. Switching to behaviorB must replace.
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.pendingReplan = { kind: "replan" };

            const behaviorA = createMockBehavior(BehaviorName.PerformJob, {
                utility: 40,
                actions: [{ type: "wait", until: 100 }],
            });
            const behaviorB = createMockBehavior(BehaviorName.Eat, {
                utility: 60,
                actions: [{ type: "wait", until: 999 }],
            });

            const system = createBehaviorSystem(() => [behaviorA, behaviorB]);
            system.onUpdate!(root, 1);

            assert.strictEqual(agent.currentBehaviorName, BehaviorName.Eat);
            assert.notStrictEqual(
                agent.actionQueue[0],
                headAction,
                "queue should be replaced, not reconciled",
            );
            assert.strictEqual((agent.actionQueue[0] as any).until, 999);
        });
    });

    describe("idle re-selection and busy commitment", () => {
        it("re-selects an idle worker with an empty queue and no pending replan", () => {
            // The core bug fix: an idle worker (no plan, pendingReplan cleared)
            // re-selects on its own instead of freezing until an external poke.
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            agent.actionQueue = [];
            agent.currentBehaviorName = null;
            agent.pendingReplan = undefined;

            const behavior = createMockBehavior(BehaviorName.PerformJob, {
                utility: 50,
                actions: [{ type: "wait", until: 100 }],
            });

            const system = createBehaviorSystem(() => [behavior]);
            system.onUpdate!(root, 1);

            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.PerformJob,
            );
            assert.strictEqual(agent.actionQueue.length, 1);
        });

        it("does not re-select a busy worker mid-plan even when a better behavior exists", () => {
            // A running plan is committed: a higher-utility behavior does not
            // preempt it. Only an empty queue or a forced replan re-selects.
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            const running = createMockBehavior(BehaviorName.PerformJob, {
                utility: 50,
                actions: [{ type: "wait", until: 999 }],
            });
            const better = createMockBehavior(BehaviorName.EngageInCombat, {
                utility: 90,
                actions: [{ type: "wait", until: 1 }],
            });

            agent.actionQueue = [{ type: "wait", until: 999 }];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.pendingReplan = undefined;

            const system = createBehaviorSystem(() => [running, better]);
            system.onUpdate!(root, 1);

            assert.strictEqual(
                agent.currentBehaviorName,
                BehaviorName.PerformJob,
            );
            assert.strictEqual(agent.actionQueue.length, 1);
            assert.strictEqual((agent.actionQueue[0] as any).until, 999);
        });

        it("does not set pendingReplan when a plan completes, keeping the worker displaceable", () => {
            // Displacement invariant: a just-finished worker must classify as
            // displaceable (pendingReplan undefined), not transient. Re-selection
            // is driven by the now-empty queue, not by a pending replan.
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;

            agent.actionQueue = [{ type: "wait", until: 0 }];
            agent.currentBehaviorName = BehaviorName.PerformJob;
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.pendingReplan = undefined;

            const system = createBehaviorSystem(() => []);
            system.onUpdate!(root, 1);

            assert.strictEqual(agent.actionQueue.length, 0);
            assert.strictEqual(agent.pendingReplan, undefined);
            assert.strictEqual(agent.currentBehaviorName, null);
        });

        it("reports an agent once when it goes idle", () => {
            const { root, worker } = createTestScene();
            const agent = worker.getEcsComponent(BehaviorAgentComponentId)!;
            agent.hysteresis = { behaviorName: BehaviorName.PerformJob };
            agent.pendingReplan = undefined;
            const tracker = new InvalidationTracker();
            tracker.attach(root);
            const system = createBehaviorSystem(() => []);

            system.onUpdate!(root, 1);
            assert.strictEqual(agent.hysteresis, null);
            assert.ok(
                tracker.wasInvalidated("worker", BehaviorAgentComponentId),
            );

            tracker.clear();
            system.onUpdate!(root, 2);
            assert.ok(
                !tracker.wasInvalidated("worker", BehaviorAgentComponentId),
            );
        });
    });
});
