# Japanese-Learning · 言葉 Kotoba

以语法为主的离线日语学习桌面应用初版。Electron + Vue 3 + Vite，无服务端，数据保存在本机 JSON 文件。

![应用界面](docs/desktop-preview.png)

## 直接体验

Windows 下双击仓库根目录的 `Start-Kotoba.cmd`，也可直接打开 `release/win-unpacked/Kotoba.exe`。当前提供免安装目录版，移动或分发时请保留整个 `win-unpacked` 文件夹。使用 `npm run dist` 可另行生成单文件便携版。

## macOS

已补充 Mac 窗口、菜单及离线语音适配。在 Mac 上执行 `brew install open-jtalk`、`npm ci`、`npm run dist:mac` 可构建当前架构的 DMG/ZIP。语音引擎随包集成，使用者无需安装语音包。已在 GitHub Actions 的 Apple 芯片及 Intel Mac 上通过语音与逻辑测试并生成安装包，尚未完成手工界面验收和 Apple 公证；详细构建、签名与验收步骤见 [macOS 说明](docs/macOS.md)。

## 开发与构建

安装 Node.js 22.18+ 或 24 LTS 后运行：

```sh
npm install
npm run dev:desktop
```

```sh
npm run build     # 构建 Vue 界面
npm start         # 打开桌面应用
npm test          # 内容结构、本地 JSON 持久化和恢复测试
npm run test:desktop # 实际桌面交互测试与截图（使用临时学习记录）
npm run dist      # 生成 Windows 便携版
```

`npm run dev` 仅启动浏览器界面预览。Vite 只是开发时的构建工具；打包后的桌面应用直接加载本地文件，没有服务端。浏览器预览使用 localStorage；桌面端使用真实 JSON 文件。

## 当前内容与功能

- 第二版《标准日本语》初级上第 1～24 课：132 个语法点、409 条中日对照例句、1109 条课内词汇记录（按字形和读音去重后 1106 个单词／表达）。
- 用户提供 PDF 的初级下第 25～48 课：206 个语法与用法条目、618 条中日对照例句、1078 条课内词汇记录（去重后 1076 个单词／表达）。
- 顶部可选择初级上／初级下，再按课次或整册学习；每册搜索、词汇目录与随机模式按当前册次筛选，同形异读词分别保留。
- 界面只有「语法学习」和「单词学习」两个入口，不展示收藏、统计、练习或设置面板。
- 点击「随机模式」可将窗口切换成固定 480×480、始终置顶的卡片，从当前课次（或单词搜索结果）中有配套例句的词汇随机抽取，一轮内不重复。卡片只显示单词、读音、释义和一条中日对照例句。每 30 分钟自动切换下一词，一轮结束后重新洗牌继续循环；手动切词后重新计时，退出模式停止计时。支持离线朗读、左右方向键切换、Esc 退出并恢复原窗口。
- 右上角「主题」提供海盐蓝、雾蓝灰、纸页米白、午夜蓝四套外观，可实时预览。随机卡片右上角的调色盘按钮也可以切换；选择自动保存在本地 `progress.json` 的 `theme` 字段，重启后继续使用。深色主题同时适配窗口外观。
- 普通窗口和随机卡片都限制在显示器可用区域内，避开任务栏；支持在多显示器之间拖动，显示器断开或分辨率变化时自动调整位置。
- 语法页直接阅读接续、说明和例句；单词页显示单词、假名、释义和相关例句，两者可以相互跳转。
- 日语例句默认 30px，中文翻译 19px，用法说明 18px；单词详情 49px。缩窄窗口时仍保持大字号。
- 搜索整册语法、例句、单词、假名和释义；支持上一个／下一个。每课可展开教材原页，图片已随应用打包，无需联网。
- 可关闭假名；内置 Open JTalk + Mei 日语女声，例句、单词均离线朗读，无需安装 Windows 日语语音包。再次点击可停止。
- 学习阶段和假名偏好自动保存在本地 JSON；保留旧版已有记录。

## 教材范围说明

初级上依据 `docs/初级上/` 的 125 张第二版图片整理，去重后保留 123 页；初级下依据 `docs/初级下/初级下.pdf` 整理，保留 174 张正文及单元补充原页。下册按用户确认的**书内印刷页码**排除第 288 页及之后，课内练习、模拟试题、答案和后续附录也不导入。PDF 第 288 页对应书内第 273 页，是第 48 课生词表，已保留。语法讲解经整理，例句包含课本及补充例句；单元补充词汇和文化专栏可从原页查阅，未声称逐条转录所有专栏。中级、高级仍未导入。

## 本地数据

Windows 数据目录默认在 `%APPDATA%/Kotoba/`，可以在资源管理器地址栏输入这个路径打开：

- `curriculum.json`：语法、例句、词汇内容，首次运行从内置题库复制。可退出应用后编辑，重启生效。
- `progress.json`：保存阶段和假名偏好，兼容并保留旧版已有记录。采用串行临时文件写入后替换，避免并发覆盖。
- `progress.json.corrupt-时间戳.bak`：损坏文件备份（如有）。

源题库在 `src/data/curriculum.json`。应用使用 `curriculum-bundled.json` 记录上次内置题库，更新时合并新增内容，保留可识别的个人修改，并创建 `curriculum-before-update-时间戳.json` 备份。修改内置题库后重新打包即可更新已有安装。内容格式：`汉字[かんじ]` 显示假名，`{重点语法}` 显示高亮。

导入来源、各课条目数量与范围见 [教材内容核对](docs/textbook-coverage.md)。整理数据在 `src/data/shokyu1-grammar.cjs`、`shokyu1-vocabulary.cjs`、`shokyu2-grammar.cjs`、`shokyu2-vocabulary.cjs`；各册的 `shokyu*-sources.json` 记录来源与校验值。运行 `npm run import:curriculum`（旧别名 `import:shokyu1` 仍有效）重新生成上下册课程；需要原始资料、内置语音词典和已随仓库保存的原页图片，不需要 OCR 工具或网络。随后运行 `npm run build` 并重新打包。

## 内置日语语音

Windows 10/11 x64 运行版包含 `resources/speech` 下的日语合成引擎、词典、Mei normal 女声及应用本地运行库，增加约 105 MB。使用系统自带的 .NET Framework 4.x 运行轻量桥接程序，不需要日语语音包、Python、账号、网络或服务端。首次运行也不会再下载模型。

Mei 是偏清晰的统计合成声音，语速设为 0.85 倍；人名、多音字等仍可能出现读音或音调预测误差。声音模型归属名古屋工业大学 / MMDAgent，采用 CC BY 3.0；组件出处与完整许可在 [NOTICE](resources/speech/NOTICE.md)。[试听生成的日语音频](docs/japanese-voice-sample.wav)。

桥接源码是 `native/SpeechHost.cs`。Windows 开发者可使用 `scripts/build-speech.ps1` 重新编译；仓库已包含编译好的 `KotobaSpeech.exe`，普通运行和打包不需要重新编译。打包配置用 `extraResources` 将所有语音资源放在 ASAR 外部，分发时需要保留整个运行文件夹。

语音验证：`node --test tests/speech.test.cjs`；`node tests/offline-speech.smoke.cjs` 检查禁用系统语音、断网情况下的实际播放；`node tests/speech-catalog.cjs` 检查全部课程例句和单词的离线合成。

## 项目结构

```text
electron/main.cjs        桌面窗口、本地课程与偏好、离线语音 IPC
electron/preload.cjs     受限的桌面桥接 API
electron/store.cjs       JSON 验证、保存与恢复
src/App.vue             Vue 学习界面与交互
src/style.css           视觉和响应式布局
src/data/curriculum.json 本地课程数据
tests/                  持久化、内容与桌面交互验证
```

采用 Electron 官方建议的 context isolation、sandbox 和 preload IPC；渲染进程不直接获得 Node.js 或任意文件系统访问权限。参考：[Electron IPC](https://www.electronjs.org/docs/latest/tutorial/ipc)、[Vue 官方快速开始](https://vuejs.org/guide/quick-start)。
