import { type SelectedWorldItem } from "../../../../selection/selectedWorldItem.ts";
import { type StateContext } from "../../../../handler/stateContext.ts";
import { type ButtonCollection } from "../../../../view/buttonCollection.ts";
import {
    type ActorSelectionProvider,
    emptySelection,
} from "./actorSelectionProvider.ts";
import { SelectedEntityItem } from "../../../../selection/selectedEntityItem.ts";
import { BuildingComponentId } from "../../../../../component/buildingComponent.ts";
import { JobQueueComponentId } from "../../../../../component/jobQueueComponent.ts";
import { getSettlementEntity } from "../../../../../entity/settlementQueries.ts";
import { spriteRefs } from "../../../../../../asset/sprite.ts";
import { QueueJobCommand } from "../../../../../../server/message/command/queueJobCommand.ts";
import { ClearBuildingJobsCommand } from "../../../../../../server/message/command/clearBuildingJobsCommand.ts";
import {
    createWindmillJob,
    WindmillJobId,
} from "../../../../../job/windmillJob.ts";
import { countJobsForBuilding } from "../../../../../job/jobQuery.ts";
import { windmill } from "../../../../../../data/building/food/windmill.ts";
import type { ScaffoldButton } from "../../../../view/scaffoldButton.ts";

export class WindmillSelectionProvider implements ActorSelectionProvider {
    provideButtons(
        stateContext: StateContext,
        selection: SelectedWorldItem,
    ): ButtonCollection {
        if (!(selection instanceof SelectedEntityItem)) {
            return emptySelection;
        }

        const buildingComponent =
            selection.entity.getEcsComponent(BuildingComponentId);
        if (
            !buildingComponent ||
            buildingComponent.building.id !== windmill.id ||
            buildingComponent.scaffolded
        ) {
            return emptySelection;
        }

        const settlement = getSettlementEntity(selection.entity);
        const jobQueue = settlement.getEcsComponent(JobQueueComponentId);
        const queuedCount = jobQueue
            ? countJobsForBuilding(jobQueue, WindmillJobId, selection.entity.id)
            : 0;

        const actionText = queuedCount > 0 ? `Farm (${queuedCount})` : "Farm";

        const leftButtons: ScaffoldButton[] = [
            {
                text: actionText,
                icon: spriteRefs.empty_sprite,
                onClick: () => {
                    const job = createWindmillJob(selection.entity.id);
                    stateContext.commandDispatcher(QueueJobCommand(job));
                },
            },
        ];

        if (queuedCount > 0) {
            leftButtons.push({
                text: "Clear Queue",
                icon: spriteRefs.empty_sprite,
                onClick: () => {
                    stateContext.commandDispatcher(
                        ClearBuildingJobsCommand(
                            WindmillJobId,
                            selection.entity.id,
                        ),
                    );
                },
            });
        }

        return {
            left: leftButtons,
            right: [],
        };
    }
}
