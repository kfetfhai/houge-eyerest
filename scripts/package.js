// 打包脚本：把源码打包成 macOS Apple Silicon 的 .app
'use strict';

const { packager } = require('@electron/packager');
const path = require('node:path');

async function main() {
  const appPaths = await packager({
    dir: path.join(__dirname, '..'), // 项目根目录（mac-app）
    name: '猴哥护眼',
    platform: 'darwin',
    arch: 'arm64',
    out: path.join(__dirname, '..', 'dist'),
    overwrite: true,
    asar: true,
    prune: true,
    appBundleId: 'com.houge.eyerest',
    appVersion: '1.0.0',
    buildVersion: '1.0.0',
    appCopyright: 'Copyright © 2026 猴哥',
    // 不打包测试文件、打包脚本和 node_modules（本 App 没有生产依赖）
    ignore: [/^\/test-schedule\.js$/, /^\/scripts\//, /^\/dist\//, /^\/node_modules\//],
  });
  console.log('打包完成：');
  for (const p of appPaths) console.log('  ' + p);
}

main().catch((err) => {
  console.error('打包失败：', err);
  process.exit(1);
});
