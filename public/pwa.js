(() => {
  if (!('serviceWorker' in navigator) || document.currentScript.hasAttribute('data-dev-preview')) return;

  const panel = document.getElementById('pwaUpdate');
  const reload = document.getElementById('pwaReload');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let installPrompt, registration, applyingUpdate = false, needsReload = false;
  let hasController = !!navigator.serviceWorker.controller;

  function refreshTip() {
    const tip = document.getElementById('pwaInstallTip');
    if (!tip) return;
    const installed = standalone();
    tip.hidden = !hasController && (installed || (!ios && !installPrompt));
    tip.querySelector('[data-ios-install]').hidden = installed || !ios || !!installPrompt;
    tip.querySelector('button').hidden = installed || !installPrompt;
    tip.querySelector('[data-offline-ready]').hidden = !hasController;
  }

  window.devudrivePwa = {
    installTip() {
      return `<section class="card" id="pwaInstallTip" hidden>
        <small>Home screen</small>
        <p data-ios-install>In Safari, tap Share, then Add to Home Screen.</p>
        <button type="button" onclick="devudrivePwa.install()">Install Devu Drive</button>
        <p data-offline-ready role="status">Offline ride ready.</p>
      </section>`;
    },
    refreshTip,
    install() {
      const prompt = installPrompt;
      if (!prompt) return;
      installPrompt = null;
      refreshTip();
      prompt.prompt().catch(error => console.warn('Devu Drive install prompt failed:', error));
    }
  };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    refreshTip();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    refreshTip();
  });

  function showWaitingUpdate() {
    panel.hidden = !needsReload && (!hasController || !registration?.waiting);
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applyingUpdate) {
      location.reload();
      return;
    }
    needsReload ||= hasController;
    hasController = !!navigator.serviceWorker.controller;
    showWaitingUpdate();
    refreshTip();
  });
  reload.addEventListener('click', () => {
    if (!registration?.waiting) {
      location.reload();
      return;
    }
    applyingUpdate = true;
    reload.disabled = true;
    registration.waiting.postMessage('ACTIVATE_UPDATE');
  });

  async function register() {
    try {
      registration = await navigator.serviceWorker.register('/sw.js', {scope: '/', updateViaCache: 'none'});
      showWaitingUpdate();
      function watch(worker) {
        worker?.addEventListener('statechange', showWaitingUpdate);
      }
      watch(registration.installing);
      registration.addEventListener('updatefound', () => watch(registration.installing));
      function checkForUpdate() {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          registration.update().catch(error => console.warn('Devu Drive update check failed:', error));
        }
      }
      document.addEventListener('visibilitychange', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
      setInterval(checkForUpdate, 60 * 60 * 1000);
    } catch (error) {
      console.warn('Devu Drive offline setup failed:', error);
    }
  }

  // Do not wait for the offline download to display the menu or start a ride.
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) requestIdleCallback(register, {timeout: 2000});
    else setTimeout(register, 0);
  }, {once: true});
})();
