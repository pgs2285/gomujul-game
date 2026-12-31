// 토스 게임 리더보드. 서버는 토스가 맡고, 여기서는 점수를 보내고 랭킹 화면을 열기만 한다.
// 콘솔의 앱 정보가 승인되기 전에는 "LeaderBoard not found" 오류가 나는데, 게임은 그대로 이어진다.
import { sdk, load, save } from './platform.js';

export async function canRank() {
  try { return (await sdk).isMinVersionSupported({ android: '5.221.0', ios: '5.221.0' }); } catch { return false; }
}

// 내 최고 점수만 보낸다. 실패한 점수는 다음 판이 끝날 때 다시 보낸다.
export async function sendRank(score) {
  try {
    if (!await canRank() || await load('sent') === score) return;
    const r = await (await sdk).submitGameCenterLeaderBoardScore({ score });
    if (r?.statusCode === 'SUCCESS') save('sent', score);
    else console.warn('점수 제출 실패', r);
  } catch (e) { console.warn('점수 제출 실패', e); }
}

export async function openRank() {
  try { await (await sdk).openGameCenterLeaderboard(); return true; } catch (e) { console.warn('랭킹 열기 실패', e); return false; }
}
