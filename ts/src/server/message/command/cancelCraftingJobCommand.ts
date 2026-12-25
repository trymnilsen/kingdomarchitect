export type CancelCraftingJobCommand = {
    id: typeof CancelCraftingJobCommandId;
    buildingId: string;
    recipeId: string;
};

export function CancelCraftingJobCommand(
    buildingId: string,
    recipeId: string,
): CancelCraftingJobCommand {
    return {
        id: CancelCraftingJobCommandId,
        buildingId,
        recipeId,
    };
}

export const CancelCraftingJobCommandId = "cancelCraftingJob";
