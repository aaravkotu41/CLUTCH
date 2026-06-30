/// <reference types="vite/client" />

export async function requestNotificationPermission() {
  const isSecure = typeof window !== 'undefined' && window.isSecureContext;
  const hasSW = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const beforePermission = typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';
  
  console.log(`[Notification Diagnostics] Requesting Permission. Secure Context: ${isSecure}, Service Worker Supported: ${hasSW}, Permission Before: ${beforePermission}`);

  if (!('Notification' in window)) {
    console.warn('[Notification Diagnostics] This browser does not support desktop notification');
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    console.log(`[Notification Diagnostics] Permission After Request: ${permission}`);
    
    if (hasSW) {
      navigator.serviceWorker.getRegistration().then(reg => {
        console.log(`[Notification Diagnostics] Service Worker Registered: ${!!reg}, Scope: ${reg?.scope || 'none'}`);
      });
    }

    return permission === 'granted';
  } catch (err) {
    console.error('[Notification Diagnostics] Error requesting permission:', err);
    return false;
  }
}

export function sendLocalNotification(title: string, options?: NotificationOptions) {
  const isSecure = typeof window !== 'undefined' && window.isSecureContext;
  const hasSW = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  
  if (!('Notification' in window)) {
    console.warn('[Notification] Failed to send: Notification API not supported in this browser.');
    return;
  }

  const currentPermission = Notification.permission;
  console.log(`[Notification Diagnostics] Sending local notification. Title: "${title}", Permission: ${currentPermission}, Secure Context: ${isSecure}, SW Supported: ${hasSW}`);

  if (currentPermission === 'granted') {
    const defaultOptions: NotificationOptions = {
      icon: '/icon-192.jpg',
      badge: '/icon-192.jpg',
      requireInteraction: true,
      ...options
    };

    // Try showing via the service worker first for maximum reliability
    if (hasSW) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg && 'showNotification' in reg) {
          console.log('[Notification] Service Worker registration found. Firing via SW...');
          reg.showNotification(title, defaultOptions);
        } else {
          console.log('[Notification] No SW registration or showNotification not supported on registration. Falling back to new Notification...');
          const n = new Notification(title, defaultOptions);
          n.onclick = (e) => {
            e.preventDefault();
            window.focus();
            n.close();
          };
        }
      }).catch((err) => {
        console.error('[Notification] Error checking SW registration, falling back to new Notification:', err);
        const n = new Notification(title, defaultOptions);
        n.onclick = (e) => {
          e.preventDefault();
          window.focus();
          n.close();
        };
      });
    } else {
      console.log('[Notification] Service Worker not supported. Falling back to new Notification...');
      const n = new Notification(title, defaultOptions);
      n.onclick = (e) => {
        e.preventDefault();
        window.focus();
        n.close();
      };
    }
  } else {
    console.warn(`[Notification] Notification not sent because permission is ${currentPermission}`);
  }
}

export async function registerServiceWorker() {
  try {
    if (import.meta.env.DEV) {
      console.log('Skipping Service Worker registration in development mode');
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().then((success) => {
              if (success) {
                console.log('Successfully unregistered stale service worker in development');
              }
            });
          }
        }).catch(err => console.warn('Error getting registrations:', err));
        
        try {
          if ('caches' in window) {
            caches.keys().then((names) => {
              for (const name of names) {
                caches.delete(name);
              }
            }).catch(err => console.warn('Error clearing cache keys:', err));
          }
        } catch (cacheError) {
          console.warn('Cache API is not accessible in this context:', cacheError);
        }
      }
      return;
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });
        console.log('Service Worker registered successfully with scope:', registration.scope);
        return registration;
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  } catch (err) {
    console.warn('Service worker registration error caught:', err);
  }
}

export async function syncTasksWithServiceWorker(tasks: any[]) {
  try {
    if (import.meta.env.DEV) return;
    
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        if (registration.active) {
          registration.active.postMessage({
            type: 'SYNC_TASKS',
            tasks: tasks
          });
        }
      } catch (err) {
        console.error('Error syncing tasks with Service Worker:', err);
      }
    }
  } catch (err) {
    console.warn('Service worker task synchronization is not supported or accessible in this context:', err);
  }
}

