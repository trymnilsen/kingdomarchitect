import assert from "node:assert";
import { describe, it } from "node:test";
import { stockPile } from "../../src/data/building/wood/storage.ts";
import { EcsWorld } from "../../src/ecs/ecsWorld.ts";
import { createChunkMapComponent } from "../../src/game/component/chunkMapComponent.ts";
import {
    createHealthComponent,
    HealthComponentId,
} from "../../src/game/component/healthComponent.ts";
import {
    addJob,
    JobQueueComponentId,
} from "../../src/game/component/jobQueueComponent.ts";
import { Entity } from "../../src/game/entity/entity.ts";
import { CollectItemJob } from "../../src/game/job/collectItemJob.ts";
import { GameTime } from "../../src/game/gameTime.ts";
import { playerKingdomPrefab } from "../../src/game/prefab/playerKingdomPrefab.ts";
import { createCommandSystem } from "../../src/game/system/commandSystem.ts";
import { BuildCommand } from "../../src/server/message/command/buildCommand.ts";
import {
    CommandGameMessageType,
    SetComponentGameMessageType,
    type GameMessage,
    type SetComponentGameMessage,
} from "../../src/server/message/gameMessage.ts";
import { handleGameMessage } from "../../src/server/message/gameMessageHandler.ts";
import { PersistenceManager } from "../../src/server/persistence/persistenceManager.ts";
import { makeReplicatedEntitiesSystem } from "../../src/server/replicatedEntitiesSystem.ts";
import { createSinglePlayerMessageRouter } from "../../src/server/singlePlayerMessageRouter.ts";
import { TestAdapter } from "./persistence/testAdapter.ts";

/**
 * A server and client world connected the same way as in single player
 */
function createConnectedWorlds(): {
    server: EcsWorld;
    serverKingdom: Entity;
    clientRoot: Entity;
} {
    const clientRoot = new Entity("root");
    const router = createSinglePlayerMessageRouter((message) =>
        handleGameMessage(clientRoot, message),
    );

    const server = new EcsWorld();
    server.root.setEcsComponent(createChunkMapComponent());
    server.addSystem(
        createCommandSystem(
            new PersistenceManager(new TestAdapter()),
            new GameTime(),
        ),
    );
    server.addSystem(makeReplicatedEntitiesSystem(router.broadcast));

    const serverKingdom = playerKingdomPrefab();
    server.root.addChild(serverKingdom);

    return { server, serverKingdom, clientRoot };
}

describe("singlePlayerMessageRouter", () => {
    it("delivers a copy of the message", () => {
        const delivered: GameMessage[] = [];
        const router = createSinglePlayerMessageRouter((message) =>
            delivered.push(message),
        );
        const message: SetComponentGameMessage = {
            type: SetComponentGameMessageType,
            entity: "worker-7",
            component: createHealthComponent(50, 100),
        };

        router.broadcast(message);
        router.sendTo("player", message);

        assert.strictEqual(delivered.length, 2);
        for (const received of delivered) {
            assert.deepStrictEqual(received, message);
            assert.notStrictEqual(
                (received as SetComponentGameMessage).component,
                message.component,
            );
        }
    });

    it("keeps client changes out of the server world", () => {
        const { server, clientRoot } = createConnectedWorlds();
        const worker = new Entity("worker-7");
        worker.setEcsComponent(createHealthComponent(50, 100));
        server.root.addChild(worker);

        const clientWorker = clientRoot.findEntity("worker-7");
        assert.ok(clientWorker);
        clientWorker.requireEcsComponent(HealthComponentId).currentHp = 12;

        assert.strictEqual(
            worker.requireEcsComponent(HealthComponentId).currentHp,
            50,
        );
    });

    it("queues one build job per build command when jobs are already queued", () => {
        const { server, serverKingdom, clientRoot } = createConnectedWorlds();
        const serverQueue =
            serverKingdom.requireEcsComponent(JobQueueComponentId);
        for (const pileId of ["pile-1", "pile-2", "pile-3"]) {
            addJob(serverQueue, CollectItemJob(new Entity(pileId), "wood"));
        }
        serverKingdom.invalidateComponent(JobQueueComponentId);

        server.runGameMessage({
            type: CommandGameMessageType,
            command: BuildCommand(stockPile, { x: 12, y: 8 }),
        });

        assert.strictEqual(serverQueue.jobs.length, 4);
        assert.strictEqual(
            serverQueue.jobs.filter((job) => job.id === "buildBuildingJob")
                .length,
            1,
        );
        const clientKingdom = clientRoot.findEntity(serverKingdom.id);
        assert.ok(clientKingdom);
        assert.deepStrictEqual(
            clientKingdom.requireEcsComponent(JobQueueComponentId),
            serverQueue,
        );
    });
});
