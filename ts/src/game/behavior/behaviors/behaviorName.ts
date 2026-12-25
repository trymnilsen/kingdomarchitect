export const BehaviorName = {
    DepositHeld: "depositHeld",
    DrinkPotion: "drinkPotion",
    Eat: "eat",
    EngageInCombat: "engageInCombat",
    Garrison: "garrison",
    Haul: "haul",
    KeepWarm: "keepWarm",
    PerformJob: "performJob",
    PerformPlayerCommand: "performPlayerCommand",
    Raid: "raid",
    Restock: "restock",
    Sleep: "sleep",
    StepOutside: "stepOutside",
} as const;

export type BehaviorName = (typeof BehaviorName)[keyof typeof BehaviorName];
