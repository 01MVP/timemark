const CACHE_NAME = "mindmirror-v1";
const STATIC_CACHE = [
	"/manifest.json",
	"/icon-192.png",
	"/icon-512.png",
	"/apple-touch-icon.png",
	"/offline.html",
];

// Install event - cache static assets
self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME).then((cache) => {
			console.log("[SW] Caching static assets");
			return cache.addAll(STATIC_CACHE);
		}),
	);
	self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches.keys().then((cacheNames) => {
			return Promise.all(
				cacheNames.map((cacheName) => {
					if (cacheName !== CACHE_NAME) {
						console.log("[SW] Deleting old cache:", cacheName);
						return caches.delete(cacheName);
					}
				}),
			);
		}),
	);
	self.clients.claim();
});

// Fetch event - implement caching strategies
self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);

	// Skip non-GET requests
	if (request.method !== "GET") {
		return;
	}

	// API requests - Network First
	if (url.pathname.startsWith("/api/")) {
		event.respondWith(
			fetch(request)
				.then((response) => {
					// Clone and cache successful responses
					if (response.ok) {
						const responseClone = response.clone();
						caches.open(CACHE_NAME).then((cache) => {
							cache.put(request, responseClone);
						});
					}
					return response;
				})
				.catch(() => {
					// Fallback to cache if network fails
					return caches.match(request).then((cachedResponse) => {
						return (
							cachedResponse ||
							new Response(JSON.stringify({ error: "Offline" }), {
								status: 503,
								headers: {
									"Content-Type": "application/json",
								},
							})
						);
					});
				}),
		);
		return;
	}

	// Static assets (JS, CSS, images, fonts) - Cache First
	if (url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|gif|webp|woff2?|ttf)$/)) {
		event.respondWith(
			caches.match(request).then((cachedResponse) => {
				if (cachedResponse) {
					return cachedResponse;
				}
				return fetch(request).then((response) => {
					if (response.ok) {
						const responseClone = response.clone();
						caches.open(CACHE_NAME).then((cache) => {
							cache.put(request, responseClone);
						});
					}
					return response;
				});
			}),
		);
		return;
	}

	// Navigation requests - Network First with offline fallback
	if (request.mode === "navigate") {
		event.respondWith(
			fetch(request).catch(() => {
				return caches.match("/offline.html");
			}),
		);
		return;
	}

	// Default - Network First
	event.respondWith(
		fetch(request)
			.then((response) => {
				if (response.ok) {
					const responseClone = response.clone();
					caches.open(CACHE_NAME).then((cache) => {
						cache.put(request, responseClone);
					});
				}
				return response;
			})
			.catch(() => {
				return caches.match(request);
			}),
	);
});
