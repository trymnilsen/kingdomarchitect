import { setupLogger, log } from "./common/logging/logger.ts";
import { Game } from "./game/game.ts";
import { clearGameDatabase } from "./server/persistence/indexedDBAdapter.ts";
import { LocalServerConnection } from "./server/localServerConnection.ts";

setupLogger();

const canvasElementId = "gameCanvas";

log.info("Booting!");
window.debugChunks = true;

async function bootstrap() {
    log.info("Bootstrapping!");

    const params = new URLSearchParams(window.location.search.toLowerCase());
    if (params.has("cleargame")) {
        log.info("clearGame parameter detected, clearing saved game state...");
        await clearGameDatabase();
    }

    try {
        const serverConnection = new LocalServerConnection();
        const game = new Game(canvasElementId, serverConnection);
        await game.bootstrap();
    } catch (e) {
        log.error("Failed to bootstrap game", { error: e });
    }
}

async function registerServiceWorker() {
    // Missing outside secure contexts, e.g. plain http over the LAN.
    if (!("serviceWorker" in navigator)) {
        log.info("Service workers unavailable, offline play disabled");
        return;
    }
    await navigator.serviceWorker.register("sw.js");
}

document.addEventListener(
    "DOMContentLoaded",
    () => {
        bootstrap().catch((err) => {
            log.error("Failed to run bootstrap", { error: err });
        });
    },
    false,
);

// After load, so precaching does not compete with the game's own downloads.
window.addEventListener("load", () => {
    registerServiceWorker().catch((err) => {
        log.error("Failed to register service worker", { error: err });
    });
});
