import * as http from "node:http";
import { serveStaticFile } from "../src/server/http/staticFiles.ts";

const port = 8080;
const serveDirectory = "./public";

async function handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
): Promise<void> {
    const origin = req.headers.origin;
    if (
        origin &&
        !origin.startsWith("http://localhost") &&
        !origin.startsWith("http://127.0.0.1")
    ) {
        respondWithText(res, 403, "Forbidden - Cross-Origin Request Blocked");
        return;
    }

    if (req.method !== "GET") {
        respondWithText(res, 405, "Method Not Allowed");
        return;
    }

    const served = await serveStaticFile(req, res, serveDirectory);
    if (!served) {
        respondWithText(res, 404, "Not Found");
    }
}

function respondWithText(
    res: http.ServerResponse,
    statusCode: number,
    text: string,
): void {
    res.writeHead(statusCode, { "Content-Type": "text/plain" });
    res.end(text);
}

const server = http.createServer((req, res) => {
    res.on("finish", () => {
        console.log(
            `${new Date().toISOString()} - ${req.socket.remoteAddress} - ${req.method} ${req.url} - ${res.statusCode}`,
        );
    });

    handleRequest(req, res).catch((error: unknown) => {
        console.error("Unhandled error:", error);
        if (!res.headersSent) {
            respondWithText(res, 500, "Internal Server Error");
        }
    });
});

server.on("error", (error: Error) => {
    console.error("Server Error:", error);
});

server.listen(port, "127.0.0.1", () => {
    console.log(`Server running at http://127.0.0.1:${port}/`);
    console.log(`Serving files from: ${serveDirectory}`);
});
