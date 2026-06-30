/**
 * Clutch PWA Service Worker (Level 1 - No Backend / Push Server)
 * 
 * HONEST SCOPE NOTE:
 * In a pure client-side Level 1 setup, standard browser environments may suspend or throttle
 * Service Worker threads/timers when all tabs are closed to conserve battery and CPU.
 * To achieve 100% reliable exact-time delivery when the app has been closed for a long time,
 * a push server (like Firebase Cloud Messaging / FCM) is required (Level 2).
 * 
 * This Level 1 Service Worker provides offline-capability and handles active task reminders 
 * while the SW thread is alive. It synchronizes with the client, monitors due tasks,
 * and triggers high-importance notifications when the Clutch tab is unfocused or closed.
 */

const CACHE_NAME = 'clutch-pwa-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.jpg',
  '/icon-512.jpg'
];

// In-memory list of scheduled tasks synced from the client
let syncedTasks = [];
let notifiedTaskIds = new Set();

// Install event - Cache core static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => {
      return self.skipWaiting();
    })
  );
});

// Activate event - Claim active clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.clients.claim()
  );
});

// Cache-First strategy for static assets
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Only intercept GET requests, and don't intercept API calls
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((response) => {
        // Cache new static assets dynamically
        if (response.status === 200 && url.origin === self.location.origin) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      });
    }).catch(() => {
      // Offline fallback
      return caches.match('/index.html');
    })
  );
});

// Receive task synchronization from open tabs
self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'SYNC_TASKS') {
    // Sync scheduled tasks from the client store
    syncedTasks = event.data.tasks || [];
    // Reset notification state for tasks that are no longer due or were rescheduled
    const activeIds = new Set(syncedTasks.map(t => t.id));
    for (let id of notifiedTaskIds) {
      if (!activeIds.has(id)) {
        notifiedTaskIds.delete(id);
      }
    }
    console.log('[SW] Synced tasks from client:', syncedTasks.length);
  }
  
  if (event.data.type === 'TEST_NOTIFICATION') {
    // Utility to test a notification immediately
    const task = event.data.task || {
      id: 'test-notification-' + Date.now(),
      title: 'Test Notification from Clutch',
      whatClutchDid: 'Clicking this opens the app.',
      status: 'TODO'
    };
    showNotificationForTask(task);
  }
});

// Helper to check if any Clutch client tab is currently active/focused
async function getFocusedClient() {
  const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return clientsList.find(client => client.focused);
}

// Show a high-priority service worker notification
function showNotificationForTask(task) {
  if (notifiedTaskIds.has(task.id)) return;
  notifiedTaskIds.add(task.id);

  const title = `Clutch: ${task.title}`;
  const options = {
    body: task.whatClutchDid || task.preppedArtifact || 'Your scheduled task is ready for action.',
    icon: '/icon-192.jpg',
    badge: '/icon-192.jpg',
    requireInteraction: true,
    vibrate: [200, 100, 200, 100, 300],
    tag: `task-alert-${task.id}`,
    data: {
      taskId: task.id,
      task: task
    },
    actions: [
      { action: 'open', title: 'Open' },
      { action: 'snooze', title: 'Snooze 10m' }
    ]
  };

  self.registration.showNotification(title, options);
}

// Background monitoring loop (runs while the Service Worker is active)
setInterval(async () => {
  if (syncedTasks.length === 0) return;

  const now = new Date();
  const focusedClient = await getFocusedClient();

  // If the client is open and focused, let the in-app escalation overlay handle it
  if (focusedClient) {
    return;
  }

  for (const task of syncedTasks) {
    if (task.status === 'DONE' || !task.scheduledTime) continue;

    const scheduledDate = new Date(task.scheduledTime);
    
    // Check if the task's scheduled alert time is due
    if (now >= scheduledDate && !notifiedTaskIds.has(task.id)) {
      console.log('[SW] Task alert is due, tab is not focused. Triggering notification:', task.title);
      showNotificationForTask(task);
    }
  }
}, 5000); // Check every 5 seconds

// Handle notification interaction (click, open, snooze)
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const taskData = notification.data ? notification.data.task : null;
  const taskId = notification.data ? notification.data.taskId : null;

  notification.close();

  if (!taskId) {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
        const existingClient = clientsList.find(client => {
          const url = new URL(client.url);
          return url.pathname.startsWith('/app') || url.pathname === '/';
        });
        if (existingClient) {
          return existingClient.focus();
        }
        return self.clients.openWindow('/app');
      })
    );
    return;
  }

  if (action === 'snooze') {
    // SNOOZE ACTION
    // Reschedule the task's alert time inside the SW memory
    const taskIndex = syncedTasks.findIndex(t => t.id === taskId);
    if (taskIndex !== -1) {
      const task = syncedTasks[taskIndex];
      task.snoozeCount = (task.snoozeCount || 0) + 1;
      
      // Delay scheduledTime by 10 minutes
      const newScheduledTime = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      task.scheduledTime = newScheduledTime;
      
      // Remove from notified set so it can fire again
      notifiedTaskIds.delete(taskId);
      
      console.log(`[SW] Task ${taskId} snoozed. New scheduled time: ${newScheduledTime}`);

      // Notify any open clients to sync the snoozed task
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
        clientsList.forEach((client) => {
          client.postMessage({
            type: 'TASK_SNOOZED_BY_SW',
            taskId: taskId,
            newScheduledTime: newScheduledTime,
            snoozeCount: task.snoozeCount
          });
        });
      });

      // Show confirmation notification
      self.registration.showNotification(`Snoozing task...`, {
        body: `"${task.title}" rescheduled for 10 minutes.`,
        icon: '/icon-192.jpg',
        badge: '/icon-192.jpg',
        vibrate: [100],
        tag: `task-snoozed-confirm-${taskId}`,
        duration: 3000
      });
    }
  } else {
    // OPEN ACTION or standard click
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
        // Try to find an existing Clutch tab
        const existingClient = clientsList.find(client => {
          const url = new URL(client.url);
          return url.pathname.startsWith('/app') || url.pathname === '/';
        });

        const targetUrl = `/app/task/${taskId}`;

        if (existingClient) {
          // Focus existing tab and navigate to task
          existingClient.focus();
          existingClient.postMessage({
            type: 'DEEP_LINK_TO_TASK',
            url: targetUrl,
            taskId: taskId
          });
          return;
        }

        // If no tab is open, open a new one deep-linked to the task
        return self.clients.openWindow(targetUrl);
      })
    );
  }
});
