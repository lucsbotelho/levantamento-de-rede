// PWA (RF-24): manifest e service worker só onde o navegador os aceita (http/https). Em file:// nada é feito,
// para o arquivo único continuar abrindo sem rede e sem erro de console.

/** Service worker exige origem segura: https, ou localhost para desenvolvimento. */
export function canUseServiceWorker(location, navigator) {
 if (!navigator || !('serviceWorker' in navigator)) return false;
 if (location.protocol === 'https:') return true;
 return location.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

/** Liga o manifest e o ícone (evita o 404 do favicon) e registra o service worker. Devolve a promessa do registro, ou null quando não se aplica. */
export function setupPwa(win = window) {
 if (!canUseServiceWorker(win.location, win.navigator)) return null;
 const doc = win.document;
 for (const [rel, file, extra] of [['manifest', 'manifest.webmanifest', {}], ['icon', 'icons/icon.svg', {type: 'image/svg+xml'}]]) {
  if (doc.querySelector('link[rel="' + rel + '"]')) continue;
  const link = doc.createElement('link');
  Object.assign(link, {rel, href: new URL(file, win.location.href).href}, extra);
  doc.head.append(link);
 }
 return win.navigator.serviceWorker.register('sw.js').catch(() => null); // sem registro o app segue funcionando online
}
