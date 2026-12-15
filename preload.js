// 猴哥护眼 - 休息窗口预加载脚本（隔离上下文，只暴露最小接口）
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('eyeRest', {
  onBreakStart: (callback) => {
    ipcRenderer.on('break-start', (_event, seconds) => callback(seconds));
  },
  breakFinished: () => ipcRenderer.send('break-finished'),
  skipBreak: () => ipcRenderer.send('skip-break'),
});
