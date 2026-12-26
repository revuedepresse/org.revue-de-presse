import { cachesToDiscard, mayReload, mayTakeOver, retireOfflineWorker, workerAddress } from '~/utils/offline-worker';

const ASK_EVERY = 30 * 60 * 1000;

export default defineNuxtPlugin(() => {
  if (!('serviceWorker' in navigator)) return;

  const { offlineMode, buildCommit } = useRuntimeConfig().public;
  const caches = 'caches' in window ? window.caches : undefined;

  if (offlineMode !== true) {
    void retireOfflineWorker(navigator.serviceWorker, caches).catch(() => {
    });

    return;
  }

  const register = (): void => {
    void navigator.serviceWorker
      .register(workerAddress(String(buildCommit ?? '')))
      .then((registration) => {
        watch(registration);
      })
      .catch(() => {
      });
  };

  const watch = (registration: ServiceWorkerRegistration): void => {
    let reloading = false;

    const handOver = (): void => {
      const ready = registration.waiting;

      if (ready !== null && mayTakeOver(document.visibilityState, true)) {
        ready.postMessage({ type: 'take-over' });
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!mayReload(document.visibilityState, reloading)) return;

      reloading = true;
      window.location.reload();
    });

    registration.addEventListener('updatefound', () => {
      const arriving = registration.installing;

      arriving?.addEventListener('statechange', () => {
        if (arriving.state === 'installed') handOver();
      });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') handOver();
      else void registration.update();
    });

    window.setInterval(() => {
      void registration.update();
    }, ASK_EVERY);

    handOver();
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
});

export { cachesToDiscard };
