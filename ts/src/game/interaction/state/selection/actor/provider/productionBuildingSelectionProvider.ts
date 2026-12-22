import { type SelectedWorldItem } from "../../../../selection/selectedWorldItem.ts";
import { type StateContext } from "../../../../handler/stateContext.ts";
import { type ButtonCollection } from "../../../../view/buttonCollection.ts";
import {
    type ActorSelectionProvider,
    emptySelection,
} from "./actorSelectionProvider.ts";
import { SelectedEntityItem } from "../../../../selection/selectedEntityItem.ts";
import { BuildingComponentId } from "../../../../../component/buildingComponent.ts";
import { ProductionComponentId } from "../../../../../component/productionComponent.ts";
import { JobQueueComponentId } from "../../../../../component/jobQueueComponent.ts";
import { getSettlementEntity } from "../../../../../entity/settlementQueries.ts";
import { spriteRefs } from "../../../../../../asset/sprite.ts";
import { QueueJobCommand } from "../../../../../../server/message/command/queueJobCommand.ts";
import { ClearBuildingJobsCommand } from "../../../../../../server/message/command/clearBuildingJobsCommand.ts";
import {
    createProductionJob,
    ProductionJobId,
} from "../../../../../job/productionJob.ts";
import { countJobsForBuilding } from "../../../../../job/jobQuery.ts";
import { getProductionDefinition } from "../../../../../../data/production/productionDefinition.ts";
import { outputPolicyButton } from "./outputPolicyButton.ts";
import type { ScaffoldButton } from "../../../../view/scaffoldButton.ts";

export class ProductionBuildingSelectionProvider implements ActorSelectionProvider {
    provideButtons(
        stateContext: StateContext,
        selection: SelectedWorldItem,
    ): ButtonCollection {
        if (selection instanceof SelectedEntityItem) {
            const buildingComponent =
                selection.entity.getEcsComponent(BuildingComponentId);
            const productionComponent = selection.entity.getEcsComponent(
                ProductionComponentId,
            );

            if (buildingComponent && productionComponent) {
                const definition = getProductionDefinition(
                    productionComponent.productionId,
                );
                if (!definition) {
                    return emptySelection;
                }

                const settlement = getSettlementEntity(selection.entity);
                const jobQueue =
                    settlement.getEcsComponent(JobQueueComponentId);
                const queuedCount = jobQueue
                    ? countJobsForBuilding(
                          jobQueue,
                          ProductionJobId,
                          selection.entity.id,
                      )
                    : 0;

                let actionText = definition.actionName;
                if (queuedCount > 0) {
                    actionText = `${definition.actionName} (${queuedCount})`;
                }

                const leftButtons: ScaffoldButton[] = [
                    {
                        text: actionText,
                        icon: spriteRefs.empty_sprite,
                        onClick: () => {
                            const job = createProductionJob(
                                selection.entity.id,
                            );
                            stateContext.commandDispatcher(
                                QueueJobCommand(job),
                            );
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
                                    ProductionJobId,
                                    selection.entity.id,
                                ),
                            );
                        },
                    });
                }

                leftButtons.push(
                    outputPolicyButton(stateContext, selection.entity),
                );

                return {
                    left: leftButtons,
                    right: [],
                };
            }
        }

        return emptySelection;
    }
}
