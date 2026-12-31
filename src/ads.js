// 전면 광고. 지금은 꺼져 있다. 켜기 전에 README 의 "광고 연습"을 읽을 것.
import { sdk } from './platform.js';

export const ADS_ON = false;                          // true 로 바꾸면 켜진다
const AD_GROUP_ID = 'ait-ad-test-interstitial-id';    // 토스 공식 테스트 ID. 실제 ID는 출시 직전에만 넣는다
const EVERY = 3;                                      // 세 판마다 한 번

let ready = false;

export const adTurn = plays => ADS_ON && ready && plays > 0 && plays % EVERY === 0;

// 광고는 미리 불러 둔다. 실패하면 광고 없이 게임을 계속한다(재시도로 몰아치지 않는다).
export async function preloadAd() {
  if (!ADS_ON || ready) return;
  try {
    const { loadFullScreenAd } = await sdk;
    if (!loadFullScreenAd.isSupported()) return;
    const off = loadFullScreenAd({
      options: { adGroupId: AD_GROUP_ID },
      onEvent: e => { if (e.type === 'loaded') { ready = true; off?.(); } },
      onError: e => console.warn('광고 불러오기 실패', e),
    });
  } catch { /* 토스 밖 */ }
}

export function showAd() {
  return new Promise(async done => {
    let off, ended = false;
    const end = () => { if (ended) return; ended = true; ready = false; clearTimeout(guard); off?.(); done(); setTimeout(preloadAd, 1000); };
    // 광고가 뜨지 않으면 5초 뒤 게임으로 돌아간다
    const guard = setTimeout(end, 5000);
    try {
      const { showFullScreenAd } = await sdk;
      off = showFullScreenAd({
        options: { adGroupId: AD_GROUP_ID },
        onEvent: e => {
          if (e.type === 'show' || e.type === 'impression') clearTimeout(guard);
          if (e.type === 'dismissed' || e.type === 'failedToShow') end();
        },
        onError: end,
      });
    } catch { end(); }
  });
}
