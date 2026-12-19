import { bins } from "../generated/sprites.ts";

declare const self: ServiceWorkerGlobalScope;

// Fetches are network first, so deploys do not need a new cache name.
const cacheName = "kingdom-architect-v1";

// The page loads these before the worker is installed, so they are fetched
// again here to make the first visit playable offline.
const appShell = [
    "./",
    "dist/bundle.js",
    "asset/silkscreen_regular.ttf",
    ...bins.map((bin) => `asset/${bin.filename}`),
];

self.addEventListener("install", (event) => {
    event.waitUntil(install());
});

self.addEventListener("activate", (event) => {
    event.waitUntil(activate());
});

self.addEventListener("fetch", (event) => {
    const isSameOriginGet =
        event.request.method === "GET" &&
        new URL(event.request.url).origin === self.location.origin;
    if (!isSameOriginGet) {
        return;
    }

    event.respondWith(fetchNetworkFirst(event));
});

async function install(): Promise<void> {
    const cache = await caches.open(cacheName);
    // Skip the HTTP cache so a stale copy is not stored for offline use.
    const requests = appShell.map(
        (url) => new Request(url, { cache: "no-cache" }),
    );
    await cache.addAll(requests);
    // The cache only mirrors the network, so old pages lose nothing.
    await self.skipWaiting();
}

async function activate(): Promise<void> {
    const cacheNames = await caches.keys();
    const staleCaches = cacheNames.filter((name) => name !== cacheName);
    await Promise.all(staleCaches.map((name) => caches.delete(name)));
    await self.clients.claim();
}

async function fetchNetworkFirst(event: FetchEvent): Promise<Response> {
    const cache = await caches.open(cacheName);
    try {
        const response = await fetch(event.request, { cache: "no-cache" });
        // Excludes 206 partial responses.
        if (response.status === 200) {
            event.waitUntil(cache.put(event.request, response.clone()));
        }
        return response;
    } catch (networkError) {
        // So "/?cleargame" also works offline.
        const cached = await cache.match(event.request, {
            ignoreSearch: true,
        });
        if (!cached) {
            throw networkError;
        }
        return cached;
    }
}
