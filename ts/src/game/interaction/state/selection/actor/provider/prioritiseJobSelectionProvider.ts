import { type SelectedWorldItem } from "../../../../selection/selectedWorldItem.ts";
import { type StateContext } from "../../../../handler/stateContext.ts";
import { type ButtonCollection } from "../../../../view/buttonCollection.ts";
import {
    type ActorSelectionProvider,
    emptySelection,
} from "./actorSelectionProvider.ts";
import { SelectedEntityItem } from "../../../../selection/selectedEntityItem.ts";
import { JobQueueComponentId } from "../../../../../component/jobQueueComponent.ts";
import { findPlayerKingdom } from "../../../../../component/playerKingdomComponent.ts";
import { findJobsToPrioritise } from "../../../../../job/jobPriority.ts";
import { spriteRefs } from "../../../../../../asset/sprite.ts";
import { PrioritiseJobCommand } from "../../../../../../server/message/command/prioritiseJobCommand.ts";

/**
 * Adds a "Prioritise job" button to any entity that is the target of a queued
 * job in the player's job queue (a building waiting to be built, a resource to
 * be chopped/mined, etc.). Pressing it prioritises every job on that entity.
 * The button is hidden when there are none left to prioritise.
 */
export class PrioritiseJobSelectionProvider implements ActorSelectionProvider {
    provideButtons(
        stateContext: StateContext,
        selection: SelectedWorldItem,
    ): ButtonCollection {
        if (!(selection instanceof SelectedEntityItem)) {
            return emptySelection;
        }

        const entity = selection.entity;

        // Jobs live on the player kingdom's queue, not on the targeted entity's
        // ancestor chain (resources sit on world chunks, not under the kingdom),
        // so look the queue up from the root. Only the player's own queue is
        // searched, so goblin/enemy work is never offered here.
        const playerKingdom = findPlayerKingdom(entity.getRootEntity());
        const jobQueue = playerKingdom?.getEcsComponent(JobQueueComponentId);
        if (!jobQueue) {
            return emptySelection;
        }

        if (findJobsToPrioritise(jobQueue, entity).length === 0) {
            return emptySelection;
        }

        return {
            left: [
                {
                    text: "Prioritise job",
                    icon: spriteRefs.empty_sprite,
                    onClick: () => {
                        stateContext.commandDispatcher(
                            PrioritiseJobCommand(entity.id),
                        );
                    },
                },
            ],
            right: [],
        };
    }
}
