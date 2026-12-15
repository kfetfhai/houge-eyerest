# 猴哥护眼 Houge EyeRest

macOS 菜单栏护眼提醒 App，专治久坐盯屏幕。

按 20-20-20 法则，每 20 分钟提醒你休息 20 秒，看向约 6 米外，满屏弹窗，想躲都躲不掉。

## 功能

- 菜单栏眼睛图标加倒计时，随时知道还剩多久休息
- 每 20 分钟满屏休息 20 秒，倒计时结束自动消失
- 休息前 30 秒提前提醒，手头的事来得及收尾
- 开始休息和结束休息各响一次系统铃声
- 开机自启，装上就不用再管它

## 安装

用 Homebrew 安装：

```bash
brew tap-new houge/tap
# 把 houge-eyerest.rb 拷进 tap 的 Casks 目录后
brew install --cask houge-eyerest
```

或者从源码运行：

```bash
npm install
npm start
```

打包成 App：

```bash
npm run package
```

## 技术

Electron 写的，核心就三个文件，main.js 管窗口和托盘，schedule.js 管计时，break.html 是休息页。

计时逻辑有测试，`npm test` 就能跑。

## 作者

猴哥 [@HougeSoL](https://x.com/HougeSoL)，自己眼睛干，自己做的。

## 许可

MIT，随便用，改好了记得回来点颗星。
