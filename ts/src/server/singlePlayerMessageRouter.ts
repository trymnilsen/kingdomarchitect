import type { GameMessage } from "./message/gameMessage.ts";
import type { MessageRouter } from "./messageRouter.ts";

/**
 * Routes all messages to the one client in single player.
 *
 * Messages are cloned because the client stores the components it receives and
 * would otherwise be changing the server's components.
 */
export function createSinglePlayerMessageRouter(
    postMessage: (message: GameMessage) => void,
): MessageRouter {
    const deliverCopy = (message: GameMessage) =>
        postMessage(structuredClone(message));

    return {
        broadcast: deliverCopy,
        sendTo: (_playerId, message) => deliverCopy(message),
    };
}
