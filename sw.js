// Service Worker: network-first con respaldo en caché para uso offline.

const VERSION = 'el-sistema-v25';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './css/redesign.css',
  './js/app.js',
  './js/ui.js',
  './js/ui-body.js',
  './js/ui-nutrition.js',
  './js/windows.js',
  './js/radar.js',
  './js/avatar.js',
  './js/milestones.js',
  './js/db.js',
  './js/game.js',
  './js/habits.js',
  './js/quests.js',
  './js/progression.js',
  './js/body.js',
  './js/nutrition.js',
  './js/planner.js',
  './js/foods.js',
  './js/recipes.js',
  './js/data.js',
  './js/util.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './img/monarch_avatar.jpg',
  './img/shadow_knight.jpg',
  './img/presets/default.jpg',
  './img/presets/medium.jpg',
  './img/presets/tan.jpg',
  './img/presets/dark.jpg',
  './img/classes/fighter.jpg',
  './img/classes/tank.jpg',
  './img/classes/ranger.jpg',
  './img/classes/scholar.jpg',
  './img/stages/stage_0.jpg',
  './img/stages/stage_1.jpg',
  './img/stages/stage_2.jpg',
  './img/stages/stage_3.jpg',
  './img/stages/stage_4.jpg',
  './img/stages/stage_5.jpg',
  './img/stages/default/stage_0.jpg',
  './img/stages/default/stage_1.jpg',
  './img/stages/default/stage_2.jpg',
  './img/stages/default/stage_3.jpg',
  './img/stages/default/stage_4.jpg',
  './img/stages/default/stage_5.jpg',
  './img/stages/medium/stage_0.jpg',
  './img/stages/tan/stage_0.jpg',
  './img/stages/dark/stage_5.jpg',
  './sounds/bgm.mp3',
  './sounds/click.mp3',
  './sounds/complete.mp3',
  './sounds/error.wav',
  './sounds/levelup.mp3',
  './sounds/notify.wav',
  './sounds/penalty.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches
          .open(VERSION)
          .then((cache) => cache.put(request, copy))
          .catch(() => {});
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || caches.match('./index.html')),
      ),
  );
});
