import type { Phase } from "../../component/dayComponent.ts";

export type StatusBarValues = {
    phase: Phase;
    day: number;
    score: number;
    population: number;
    idle: number;
};

export type StatusBarWording = {
    time: string;
    kingdom: string;
    /** Separate from the kingdom text because it is drawn in another color. */
    idle: string | null;
};

const minimumGap = 16;

export function chooseStatusBarWording(
    values: StatusBarValues,
    availableWidth: number,
    measureWidth: (text: string) => number,
): StatusBarWording {
    const full = fullWording(values);
    if (wordingWidth(full, measureWidth) <= availableWidth) {
        return full;
    }
    return compactWording(values);
}

function fullWording(values: StatusBarValues): StatusBarWording {
    let idle: string | null = null;
    if (values.idle > 0) {
        idle = ` (${values.idle} idle)`;
    }
    return {
        time: `${capitalise(values.phase)}  ·  Day ${values.day}`,
        kingdom: `ks: ${values.score}  ·  People: ${values.population}`,
        idle,
    };
}

function compactWording(values: StatusBarValues): StatusBarWording {
    let idle: string | null = null;
    if (values.idle > 0) {
        idle = ` (${values.idle})`;
    }
    return {
        time: `D${values.day}`,
        kingdom: `${values.score} · ${values.population}`,
        idle,
    };
}

function wordingWidth(
    wording: StatusBarWording,
    measureWidth: (text: string) => number,
): number {
    let width =
        measureWidth(wording.time) + minimumGap + measureWidth(wording.kingdom);
    if (wording.idle) {
        width += measureWidth(wording.idle);
    }
    return width;
}

function capitalise(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}
