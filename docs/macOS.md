# macOS 构建与验证

已在 GitHub Actions 的 Apple 芯片和 Intel Mac 构建机上分别生成 DMG/ZIP，并通过真实 Open JTalk 离线合成、取消、缓存及应用逻辑测试。尚未完成手工界面验收和 Apple 公证。

## 在 Mac 上构建

需要 Node.js 22.18+、Xcode Command Line Tools 和 Homebrew。在项目根目录运行：

```sh
brew install open-jtalk
npm ci
npm run dist:mac
```

`dist:mac` 自动准备离线语音、构建界面并打包 DMG 和 ZIP。Apple 芯片 Mac 生成 arm64 包，Intel Mac 生成 x64 包，文件名包含架构。请分别在对应架构机器上构建，不要使用 Windows 的 node_modules 或强行跨架构打包。准备脚本会校验语音架构，复制并重定位非系统动态库。安装包内包含引擎、词典和 Mei 女声；使用者不需要安装 Homebrew、日语语音包或联网下载模型。

开发运行：

```sh
npm run prepare:mac
npm run dev:desktop
```

课程和学习记录保存在 `~/Library/Application Support/Kotoba/`。可在退出应用后复制 Windows 下的 JSON 文件到此目录迁移数据。

默认构建采用本地 ad-hoc 签名，未经过 Apple 公证。对外分发需开发者配置自己的 Developer ID 签名和 Apple 公证；此仓库不包含证书或账号凭据。不建议通过关闭系统安全检查来分发应用。

## 真机验收

```sh
npm test
npm run build
node tests/mac.smoke.cjs
node tests/review-timer.smoke.cjs
```

检查：断网下单词与例句均能朗读；上下册及课次切换；Cmd+C/V/A 的搜索输入；Dock 图标；关闭窗口后从 Dock 重新打开；随机卡片固定尺寸、置顶、跨桌面显示、退出恢复；全屏与多显示器边界；30 分钟自动切词。睡眠期间不会连续跳过多张卡片，唤醒后恢复计时回调。

参考：[Homebrew Open JTalk](https://formulae.brew.sh/formula/open-jtalk)、[electron-builder v26 macOS 配置](https://www.electron.build/v26/docs/mac/)。

## 可搬到 Mac 的构建包

`release/Kotoba-Mac-build-kit.zip` 是源代码构建包，**不是可安装的 Mac 软件**。它包含界面、课程、教材原页、词典、声音模型和构建脚本，不含 Windows node_modules 或用户学习记录。

解压到 Mac 后，在该目录的终端运行：

```sh
bash Build-Mac.command
```

脚本要求已安装 Node.js 和 Homebrew，会安装构建用 Open JTalk 并生成当前芯片架构的 DMG/ZIP，完成后打开 release 目录。构建过程需要网络；生成的软件离线运行。

如果使用 GitHub，将项目放到你自己的仓库后，在 Actions 中手动运行 **Build Mac packages**。工作流分别使用 Apple 芯片及 Intel Mac 构建机，在 Artifacts 中提供对应 DMG/ZIP。当前只创建了本地工作流文件，尚未上传源码或启动云端任务。

## 本次构建产物

[构建记录](https://github.com/absdog/Japanese-Learning/actions/runs/49084840596) 中两个架构均成功。下载到本机的安装包分别位于 `release/macOS-arm64/`（M 系列芯片）和 `release/macOS-x64/`（Intel）。Apple 公证尚未配置。
