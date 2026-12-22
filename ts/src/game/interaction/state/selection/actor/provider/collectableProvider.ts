import { spriteRefs } from "../../../../../../asset/sprite.ts";
import { QueueJobCommand } from "../../../../../../server/message/command/queueJobCommand.ts";
import { isEquippableItem } from "../../../../../../data/inventory/inventoryItemHelpers.ts";
import {
    CollectableComponentId,
    hasCollectableItems,
} from "../../../../../component/collectableComponent.ts";
import { GroundItemComponentId } from "../../../../../component/groundItemComponent.ts";
import { collectJobsForEntity } from "../../../../../job/collectJobsForEntity.ts";
import { EquipUnitSelectionState } from "../../../equip/equipUnitSelectionState.ts";
import { type StateContext } from "../../../../handler/stateContext.ts";
import { SelectedEntityItem } from "../../../../selection/selectedEntityItem.ts";
import { type SelectedWorldItem } from "../../../../selection/selectedWorldItem.ts";
import { type ButtonCollection } from "../../../../view/buttonCollection.ts";
import { type ScaffoldButton } from "../../../../view/scaffoldButton.ts";
import {
    type ActorSelectionProvider,
    emptySelection,
} from "./actorSelectionProvider.ts";

export class CollectableProvider implements ActorSelectionProvider {
    provideButtons(
        stateContext: StateContext,
        selection: SelectedWorldItem,
    ): ButtonCollection {
        if (!(selection instanceof SelectedEntityItem)) return emptySelection;

        const collectable = selection.entity.getEcsComponent(
            CollectableComponentId,
        );
        if (!collectable || !hasCollectableItems(collectable)) {
            return emptySelection;
        }

        const buttons: ScaffoldButton[] = [
            {
                text: "Collect",
                icon: spriteRefs.empty_sprite,
                onClick: () => {
                    const entity = selection.entity;
                    const jobs = collectJobsForEntity(
                        entity.getRootEntity(),
                        entity,
                    );
                    for (const job of jobs) {
                        stateContext.commandDispatcher(QueueJobCommand(job));
                    }
                    stateContext.stateChanger.clear();
                },
            },
        ];

        // Ground piles holding equippable items also expose an Equip
        // button that opens slot picker → unit picker.
        const isGroundPile = selection.entity.hasComponent(
            GroundItemComponentId,
        );
        if (isGroundPile) {
            const equipStack = collectable.items.find((stack) =>
                isEquippableItem(stack.item),
            );
            if (equipStack) {
                const sourceId = selection.entity.id;
                const itemId = equipStack.item.id;
                buttons.push({
                    text: "Equip",
                    icon: spriteRefs.empty_sprite,
                    children: [
                        {
                            text: "Primary",
                            icon: spriteRefs.empty_sprite,
                            onClick: () => {
                                stateContext.stateChanger.push(
                                    new EquipUnitSelectionState(
                                        sourceId,
                                        itemId,
                                        "primary",
                                    ),
                                );
                            },
                        },
                        {
                            text: "Secondary",
                            icon: spriteRefs.empty_sprite,
                            onClick: () => {
                                stateContext.stateChanger.push(
                                    new EquipUnitSelectionState(
                                        sourceId,
                                        itemId,
                                        "secondary",
                                    ),
                                );
                            },
                        },
                    ],
                });
            }
        }

        return { left: buttons, right: [] };
    }
}
