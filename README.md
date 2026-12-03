# 微醺手册 · Sip & Find

微醺手册是一个离线鸡尾酒配方查找与调酒练习工具。从手边的材料找酒谱，核对中英文步骤，或用实验台试调并查看选料和用量评分。

## 下载与安装

安装包、升级说明和 SHA-256 校验文件见 [GitHub Releases](https://github.com/Chemkoishi/sip-and-find/releases/latest)。

- 在 **Windows x64** 上，完整解压 Windows ZIP 后运行目录里的「微醺手册.exe」。
- 在 **Android 7.0 及以上**，打开 APK 文件安装。沿用本地旧版签名与应用标识。升级前可在软件里导出个人资料备份。详见 [安卓安装和构建](ANDROID.md)。

## 配方查找和调酒练习

- 按基酒、利口酒、果汁、装饰、其他材料和做法筛选。严格匹配要求必需材料齐备，模糊匹配会显示缺项。库存按规格归类，白、金、黑朗姆各自计算。
- 公开版包含 **1,552 份配方版本、1,313 组酒名**。支持中文和来源语言搜索，步骤可以切换中文、来源文字或中外文对照。IBA 和独立整理条目提供双语步骤整理，社区参考译文保留标记。详情有同名版本、经典变体比较、用量换算与跟做清单。
- 在任意页面或配方详情打开右侧「译」。选句时可先划选文字，也可在面板里点选一句。整页以译文显示当前界面的文字并可一键还原。「酒名」保留中文与各语言原名互查。内置文本优先使用离线译文，点击联网翻译时才将对应文字发送到 MyMemory。
- 调酒实验台支持定量倒入和长按倒入，也可选择杯型。点击「搅拌」或「摇和」，酒液会从原杯倒入搅拌杯或摇酒壶。拖吧勺可沿杯壁搅拌，往返拖摇酒壶会带动酒液与冰块撞向壶壁或壶盖。拖背景可转动视角。
- 「试调」包含挑战和练习两个模式。挑战按自由调制的配料匹配酒谱。练习支持选目标或随机点单，也可从配方详情带入指定版本，调整份数、查看实时差额并按实倒量评分。切换模式时，各自保留杯中配料和评分。[迭代参考](docs/practice-iteration-references.md)
- 保存练习后，可从「我的」打开历史记录，比较同款得分、查看该次配料差额或重练这杯。练习结果随个人资料一同备份。
- 完成后可倒回原杯并对照 **247 份常见配方**评分。液层、颗粒碰撞、蛋清泡沫和成品打光在同一块轻量画布上呈现。评分使用实际加入的剂量。
- 从「我的」进入酒柜、收藏、历史记录、配方和清单。个人资料保存在当前设备，可通过 JSON 备份转移。

<details>
<summary>查看界面预览</summary>

![配方详情和版本切换](docs/images/recipe-detail.png)

![窄屏调酒实验台与成品打光](docs/images/mobile-lab.png)

</details>

## 从源码运行

本地构建使用 **Node.js 24** 和 **pnpm 11**。首次安装依赖与准备平台工具链时需要联网。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm dev
```

浏览器打开 `http://127.0.0.1:4317`。在 Windows 上可用 `pnpm start` 启动 Electron，或用 `pnpm build:windows` 构建便携 ZIP。`pnpm build:web` 生成 Capacitor 使用的 `dist/`。

## 项目结构

| 目录 | 用途 |
| --- | --- |
| `web/` | 共用界面、选材匹配、酒名与步骤切换 |
| `web/data/` | 离线配方 JSON、材料规格、经典系列 |
| `web/lab/` | 调酒实验台、粒子模拟和评分 |
| `desktop/`、`android/`、`native/` | Windows 与 Android 的平台入口和本地存储 |
| `scripts/`、`tests/` | 数据检查、SQLite 导出、构建和测试 |

修改配方后运行 `pnpm data:export` 重建衍生数据和 SQLite。项目代码采用 MIT 许可。配方的出处、快照版本与适用许可见 [数据来源](database/licenses/SOURCES.md)。请通过问题模板提交软件问题或配方纠错。[GitHub Issues](https://github.com/Chemkoishi/sip-and-find/issues/new/choose)

开发流程见 [贡献指南](CONTRIBUTING.md)。维护者可按 [维护与发布](docs/RELEASING.md) 构建、核对和发布新版本。
