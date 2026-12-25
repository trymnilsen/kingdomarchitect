import assert from "node:assert";
import { describe, it } from "node:test";
import {
    createHungerComponent,
    HungerComponentId,
} from "../../../src/game/component/hungerComponent.ts";
import { Entity } from "../../../src/game/entity/entity.ts";
import { hungerSystem } from "../../../src/game/system/hungerSystem.ts";
import { InvalidationTracker } from "../behavior/behaviorTestHelpers.ts";

function updateWithHunger(initialHunger: number): {
    entity: Entity;
    tracker: InvalidationTracker;
} {
    const root = new Entity("root");
    const entity = new Entity("worker-7");
    entity.setEcsComponent(createHungerComponent(initialHunger, 2));
    root.addChild(entity);
    const tracker = new InvalidationTracker();
    tracker.attach(root);

    hungerSystem.onUpdate!(root, 1);

    return { entity, tracker };
}

describe("hungerSystem", () => {
    it("reports the component when hunger increases", () => {
        const { entity, tracker } = updateWithHunger(30);

        assert.strictEqual(
            entity.requireEcsComponent(HungerComponentId).hunger,
            32,
        );
        assert.ok(tracker.wasInvalidated("worker-7", HungerComponentId));
    });

    it("reports nothing when hunger is already at its maximum", () => {
        const { entity, tracker } = updateWithHunger(100);

        assert.strictEqual(
            entity.requireEcsComponent(HungerComponentId).hunger,
            100,
        );
        assert.ok(!tracker.wasInvalidated("worker-7", HungerComponentId));
    });
});
