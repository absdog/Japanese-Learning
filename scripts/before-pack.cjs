const fs = require('node:fs');
const path = require('node:path');
module.exports = async context => {
  if (context.electronPlatformName !== 'darwin') return;
  const root = context.packager.projectDir;
  const directory = path.join(root, 'resources/speech-macos');
  for (const file of ['open_jtalk', 'mei_normal.htsvoice', 'open_jtalk_dic_utf_8-1.11/sys.dic', 'build.json']) {
    if (!fs.existsSync(path.join(directory, file))) throw new Error('Mac 离线语音未准备完成，请先运行 npm run prepare:mac');
  }
  const { Arch } = require('builder-util');
  if (JSON.parse(fs.readFileSync(path.join(directory, 'build.json'), 'utf8')).arch !== Arch[context.arch]) throw new Error('Mac 语音与安装包架构不一致，请在对应架构的 Mac 上构建。');
};
