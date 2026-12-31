import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // 콘솔에 등록한 appName 과 똑같아야 한다. 콘솔에 등록한 뒤에는 바꿀 수 없다.
  appName: 'gomujul-pang',
  brand: { primaryColor: '#ff4f9a' },
  // 고무줄을 그릴 때 화면이 튕기거나, 옆으로 밀어 게임이 닫히지 않게 한다
  webView: { bounces: false, overScrollMode: 'never', allowsBackForwardNavigationGestures: false },
  // 게임은 위쪽 막대를 투명하게 두고 화면을 꽉 채운다
  navigationBar: { withBackButton: true, withHomeButton: false, withTitle: false, transparentBackground: true },
  permissions: [],
  webBundleDir: 'dist',
});
