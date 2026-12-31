// 토스 앱과 주고받는 부분만 모아 둔 파일.
// 토스 밖(PC 브라우저, Microsoft Store 웹앱)에서도 게임이 그대로 돌아가도록 모두 실패를 허용한다.
const MODE = import.meta.env ? import.meta.env.MODE : 'dev';

// 'pages' 는 Microsoft Store 등록용 일반 웹 빌드라 토스 SDK를 쓰지 않는다.
export const sdk = MODE === 'pages'
  ? Promise.resolve(null)
  : import('@apps-in-toss/web-framework').catch(() => null);

const KEY = 'gomujul-';

export async function load(k) {
  try { const v = await (await sdk).Storage.getItem(KEY + k); if (v != null) return v; } catch { /* 토스 밖 */ }
  try { return localStorage.getItem(KEY + k); } catch { return null; }
}

export async function save(k, v) {
  try { localStorage.setItem(KEY + k, String(v)); } catch { /* 저장 불가 */ }
  try { await (await sdk).Storage.setItem(KEY + k, String(v)); } catch { /* 토스 밖 */ }
}

// 뒤로 가기를 누르면 종료 확인 창을 띄운다
export async function onBack(fn) {
  try { (await sdk).graniteEvent.addEventListener('backEvent', { onEvent: fn, onError() {} }); } catch { /* 토스 밖 */ }
}

export async function close() {
  try { await (await sdk).Screen.close(); } catch { history.back(); }
}

function inset(v) {
  for (const k of ['top', 'right', 'bottom', 'left'])
    if (Number.isFinite(v?.[k])) document.documentElement.style.setProperty('--' + k, v[k] + 'px');
}

export async function boot() {
  const s = await sdk;
  try { inset(s.SafeAreaInsets.get()); } catch { /* 토스 밖 */ }
  try { s.SafeAreaInsets.subscribe({ onEvent: inset }); } catch { /* 토스 밖 */ }
  if (MODE === 'pages' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
