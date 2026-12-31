import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // 콘솔에 등록한 appName 과 똑같아야 한다. 콘솔에 등록한 뒤에는 바꿀 수 없다.
  appName: 'gomujul-game',
  brand: { primaryColor: '#ff4f9a' },
  webView: {},
  permissions: [],
  webBundleDir: 'dist',
});
