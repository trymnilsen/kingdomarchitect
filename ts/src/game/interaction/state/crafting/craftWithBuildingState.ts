import type { ComponentDescriptor } from "../../../../ui/declarative/ui.ts";
import type { Entity } from "../../../entity/entity.ts";
import { InteractionState } from "../../handler/interactionState.ts";
import { CraftingComponentId } from "../../../component/craftingComponent.ts";
import type { CraftingRecipe } from "../../../../data/crafting/craftingRecipe.ts";
import { craftingView } from "./craftingView.ts";
import { createCraftingJob } from "../../../job/craftingJob.ts";
import { QueueJobCommand } from "../../../../server/message/command/queueJobCommand.ts";
import { CancelCraftingJobCommand } from "../../../../server/message/command/cancelCraftingJobCommand.ts";
import { getCraftingJobsForBuilding } from "../../../job/craftingJobQuery.ts";

export class CraftWithBuildingState extends InteractionState {
    private _selectedRecipeIndex = 0;
    private _buildingEntity: Entity;

    override get isModal(): boolean {
        return true;
    }

    override get stateName(): string {
        return "Crafting";
    }

    override getView(): ComponentDescriptor | null {
        const craftingComponent =
            this._buildingEntity.requireEcsComponent(CraftingComponentId);
        const selectedRecipe =
            craftingComponent.recipes[this._selectedRecipeIndex];
        const allJobs = getCraftingJobsForBuilding(this._buildingEntity);
        const queuedCountForRecipe = selectedRecipe
            ? allJobs.filter((j) => j.recipe.id === selectedRecipe.id).length
            : 0;

        return craftingView({
            recipes: craftingComponent.recipes,
            selectedRecipeIndex: this._selectedRecipeIndex,
            queuedCountForRecipe,
            onRecipeSelected: (index: number) => {
                this._selectedRecipeIndex = index;
            },
            onCraft: () => {
                this.onCraft(selectedRecipe);
            },
            onCancelOneJob: () => {
                this.onCancelOneJob(selectedRecipe);
            },
        });
    }

    constructor(buildingEntity: Entity) {
        super();
        if (!buildingEntity.hasComponent(CraftingComponentId)) {
            throw new Error(
                "CraftWithBuildingState requires a CraftingComponent on provided entity",
            );
        }

        this._buildingEntity = buildingEntity;
    }

    override onActive(): void {
        // No imperative UI setup needed
    }

    private onCraft(selectedRecipe: CraftingRecipe | undefined) {
        if (!selectedRecipe) {
            return;
        }

        const job = createCraftingJob(this._buildingEntity.id, selectedRecipe);
        this.context.commandDispatcher(QueueJobCommand(job));
    }

    private onCancelOneJob(selectedRecipe: CraftingRecipe | undefined) {
        if (!selectedRecipe) {
            return;
        }
        this.context.commandDispatcher(
            CancelCraftingJobCommand(
                this._buildingEntity.id,
                selectedRecipe.id,
            ),
        );
    }
}
