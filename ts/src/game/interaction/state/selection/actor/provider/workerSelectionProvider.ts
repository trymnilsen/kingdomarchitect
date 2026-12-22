import { spriteRefs } from "../../../../../../asset/sprite.ts";
import { SelectedEntityItem } from "../../../../selection/selectedEntityItem.ts";
import { type SelectedWorldItem } from "../../../../selection/selectedWorldItem.ts";
import {
    EquipmentComponentId,
    type EquipmentComponent,
    type EquipmentSlot,
} from "../../../../../component/equipmentComponent.ts";
import {
    HeldItemComponentId,
    isHeldEmpty,
    type HeldItemComponent,
} from "../../../../../component/heldItemComponent.ts";
import { PlayerUnitComponentId } from "../../../../../component/playerUnitComponent.ts";
import { Entity } from "../../../../../entity/entity.ts";
import { type StateContext } from "../../../../handler/stateContext.ts";
import { type ButtonCollection } from "../../../../view/buttonCollection.ts";
import type {
    ButtonAppearance,
    ScaffoldButton,
} from "../../../../view/scaffoldButton.ts";
import { ActorContextActionState } from "../actorContextActionState.ts";
import {
    type ActorSelectionProvider,
    emptySelection,
} from "./actorSelectionProvider.ts";
import { UnequipItemCommand } from "../../../../../../server/message/command/unequipItemCommand.ts";
import { DropHeldCommand } from "../../../../../../server/message/command/dropHeldCommand.ts";
import { EquipFromHeldCommand } from "../../../../../../server/message/command/equipFromHeldCommand.ts";
import { AttackSelectionState } from "../../../attack/attackSelectionState.ts";
import { ItemTag } from "../../../../../../data/inventory/inventoryItem.ts";
import {
    isFishingItem,
    isWeaponItem,
} from "../../../../../../data/inventory/inventoryItemHelpers.ts";
import { FishingSpotSelectionState } from "../../../fishing/fishingSpotSelectionState.ts";
import { ConsumeItemCommand } from "../../../../../../server/message/command/consumeItemCommand.ts";
import { RolePriorityState } from "../../../role/rolePriorityState.ts";
import {
    RoleComponentId,
    WorkerStance,
} from "../../../../../component/worker/roleComponent.ts";
import { UpdateWorkerStanceCommand } from "../../../../../../server/message/command/updateWorkerStanceCommand.ts";
import { StatsViewState } from "../../../stats/statsViewState.ts";
import { SetPlayerCommand } from "../../../../../../server/message/command/setPlayerCommand.ts";
import { InventoryState } from "../../../root/inventory/inventoryState.ts";
import {
    equippablePredicate,
    kingdomStockFilter,
} from "../../../../../building/stockFilter.ts";

export class WorkerSelectionProvider implements ActorSelectionProvider {
    provideButtons(
        stateContext: StateContext,
        selection: SelectedWorldItem,
    ): ButtonCollection {
        if (selection instanceof SelectedEntityItem) {
            const selectedEntity = selection.entity;
            const equipmentComponent =
                selectedEntity.getEcsComponent(EquipmentComponentId);
            const playerUnit = selectedEntity.getEcsComponent(
                PlayerUnitComponentId,
            );

            const heldComponent =
                selectedEntity.getEcsComponent(HeldItemComponentId);

            if (!!playerUnit && !!equipmentComponent) {
                return {
                    left: this.getPrimaryActions(stateContext, selectedEntity),
                    right: this.getEquipmentActions(
                        stateContext,
                        selectedEntity,
                        equipmentComponent,
                        heldComponent,
                    ),
                    collapsedButtons: { right: gearButton(heldComponent) },
                };
            } else {
                return emptySelection;
            }
        } else {
            return emptySelection;
        }
        return emptySelection;
    }

    private getEquipmentActions(
        stateContext: StateContext,
        selectedEntity: Entity,
        equipmentComponent: EquipmentComponent,
        heldComponent: HeldItemComponent | null,
    ): ScaffoldButton[] {
        const items: ScaffoldButton[] = [
            this.getSlotActions(
                equipmentComponent,
                "primary",
                stateContext,
                selectedEntity,
            ),
            this.getSlotActions(
                equipmentComponent,
                "secondary",
                stateContext,
                selectedEntity,
            ),
        ];

        if (heldComponent) {
            this.addHeldActions(
                heldComponent,
                items,
                stateContext,
                selectedEntity,
            );
        }

        return items;
    }

    private addHeldActions(
        heldComponent: HeldItemComponent,
        items: ScaffoldButton[],
        stateContext: StateContext,
        selectedEntity: Entity,
    ) {
        if (isHeldEmpty(heldComponent)) {
            items.push({
                text: "Held",
                icon: spriteRefs.empty_sprite,
            });
            return;
        }

        const item = heldComponent.item!;
        const amountLabel = stackAmountLabel(heldComponent.amount);
        let label = item.name;
        if (amountLabel) {
            label = `${item.name} ${amountLabel}`;
        }

        items.push({
            text: label,
            icon: item.asset,
            children: [
                {
                    text: "Deposit",
                    icon: spriteRefs.empty_sprite,
                    onClick: () => {
                        stateContext.commandDispatcher(
                            SetPlayerCommand(selectedEntity.id, {
                                action: "deposit",
                            }),
                        );
                    },
                },
                {
                    text: "Drop",
                    icon: spriteRefs.empty_sprite,
                    onClick: () => {
                        stateContext.commandDispatcher(
                            DropHeldCommand(selectedEntity),
                        );
                    },
                },
                {
                    text: "Equip → Primary",
                    icon: spriteRefs.empty_sprite,
                    onClick: () => {
                        stateContext.commandDispatcher(
                            EquipFromHeldCommand(selectedEntity, "primary"),
                        );
                    },
                },
                {
                    text: "Equip → Secondary",
                    icon: spriteRefs.empty_sprite,
                    onClick: () => {
                        stateContext.commandDispatcher(
                            EquipFromHeldCommand(selectedEntity, "secondary"),
                        );
                    },
                },
            ],
        });
    }

    private getSlotActions(
        equipmentComponent: EquipmentComponent,
        slot: EquipmentSlot,
        stateContext: StateContext,
        selectedEntity: Entity,
    ): ScaffoldButton {
        const label = slotLabels[slot];
        const item = equipmentComponent.slots[slot];
        if (!item) {
            return {
                text: label,
                icon: spriteRefs.empty_sprite,
                children: [
                    {
                        text: "Equip",
                        icon: spriteRefs.empty_sprite,
                        onClick: () =>
                            this.openEquipInventory(
                                stateContext,
                                selectedEntity,
                                slot,
                            ),
                    },
                ],
            };
        }

        const children: ScaffoldButton[] = [
            {
                text: "Unequip",
                onClick: () => {
                    stateContext.commandDispatcher(
                        UnequipItemCommand(selectedEntity, slot),
                    );
                },
                icon: spriteRefs.empty_sprite,
            },
        ];

        if (item.tag?.includes(ItemTag.Consumable)) {
            children.push({
                text: "Consume",
                onClick: () => {
                    stateContext.commandDispatcher(
                        ConsumeItemCommand(slot, selectedEntity),
                    );
                },
                icon: spriteRefs.empty_sprite,
            });
        }

        if (isWeaponItem(item)) {
            children.push(attackAction(stateContext, selectedEntity));
        }

        if (isFishingItem(item)) {
            children.push(fishAction(stateContext, selectedEntity));
        }

        return {
            text: label,
            icon: item.asset,
            children,
        };
    }

    /**
     * Open the stock inventory filtered to equippable items so the player can
     * pick something to fill an empty slot. Choosing an item equips it into
     * that slot on the worker.
     */
    private openEquipInventory(
        stateContext: StateContext,
        worker: Entity,
        slot: EquipmentSlot,
    ) {
        stateContext.stateChanger.push(
            new InventoryState(
                worker,
                kingdomStockFilter([equippablePredicate()]),
                slot,
            ),
        );
    }

    private getPrimaryActions(
        stateContext: StateContext,
        selectedEntity: Entity,
    ): ScaffoldButton[] {
        const items: ScaffoldButton[] = [
            {
                text: "Interact",
                onClick: () => {
                    stateContext.stateChanger.push(
                        new ActorContextActionState(selectedEntity),
                    );
                },
            },
            {
                text: "Roles",
                icon: spriteRefs.empty_sprite,
                onClick: () => {
                    stateContext.stateChanger.push(
                        new RolePriorityState(selectedEntity),
                    );
                },
            },
            {
                text: "Stats",
                icon: spriteRefs.empty_sprite,
                onClick: () => {
                    stateContext.stateChanger.push(
                        new StatsViewState(selectedEntity),
                    );
                },
            },
            {
                text: "Stance",
                icon: spriteRefs.empty_sprite,
                children: getStances(stateContext, selectedEntity),
            },
        ];

        return items;
    }
}

function getStances(stateContext: StateContext, selectedEntity: Entity) {
    const currentStance =
        selectedEntity.requireAncestorEcsComponent(RoleComponentId).stance;
    const isAgressive = currentStance == WorkerStance.Aggressive;
    return [
        {
            text: `${isAgressive ? "[x]" : ""} Aggressive`,
            icon: spriteRefs.empty_sprite,
            onClick: () => {
                stateContext.commandDispatcher(
                    UpdateWorkerStanceCommand(
                        selectedEntity,
                        WorkerStance.Aggressive,
                    ),
                );
            },
        },
        {
            text: `${!isAgressive ? "[x]" : ""} Defensive`,
            icon: spriteRefs.empty_sprite,
            onClick: () => {
                stateContext.commandDispatcher(
                    UpdateWorkerStanceCommand(
                        selectedEntity,
                        WorkerStance.Defensive,
                    ),
                );
            },
        },
    ];
}

function gearButton(heldComponent: HeldItemComponent | null): ButtonAppearance {
    if (!heldComponent || isHeldEmpty(heldComponent)) {
        return { text: "Gear" };
    }
    return {
        text: "Gear",
        icon: heldComponent.item!.asset,
        badge: stackAmountLabel(heldComponent.amount),
    };
}

function stackAmountLabel(amount: number): string | undefined {
    if (amount > 1) {
        return `×${amount}`;
    }
    return undefined;
}

/**
 * The attack entry offered under a slot holding a weapon. Both slots open the
 * same state, which weapon gets used is resolved from the attacker
 */
function attackAction(
    stateContext: StateContext,
    selectedEntity: Entity,
): ScaffoldButton {
    return {
        text: "Attack",
        onClick: () => {
            stateContext.stateChanger.push(
                new AttackSelectionState(selectedEntity),
            );
        },
        icon: spriteRefs.empty_sprite,
    };
}

// The worker resolves which tackle to use, so both slots offer the same entry
function fishAction(
    stateContext: StateContext,
    selectedEntity: Entity,
): ScaffoldButton {
    return {
        text: "Fish",
        onClick: () => {
            stateContext.stateChanger.push(
                new FishingSpotSelectionState(selectedEntity),
            );
        },
        icon: spriteRefs.empty_sprite,
    };
}

const slotLabels: Record<EquipmentSlot, string> = {
    primary: "Primary",
    secondary: "Secondary",
};
