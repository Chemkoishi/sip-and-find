# 贡献指南

发现匹配异常、翻译有误或配方缺失时，请在 Issues 附上复现步骤、软件版本或可打开的配方来源。涉及调酒实验台时，可提供杯型、实际加入的原料与剂量、操作顺序和评分。截图应遮盖个人信息。

## 修改界面或业务逻辑

1. 使用 Node.js 24 和 pnpm 11 安装已锁定的依赖：`pnpm install --frozen-lockfile`。
2. `pnpm dev` 启动本地预览，确认桌面与窄屏均能操作。
3. `pnpm test` 检查匹配、材料归并、双语、离线数据和调酒评分。
4. 提交 Pull Request，说明改动影响和验证方式。

## 增补或纠正酒谱

在 `web/data/recipes.json` 维护配方，已有酒款的变体应使用其名称组。新条目应带有来源链接、来源版本、调制步骤、杯型和用量依据。酒名可以标记为沿用中文名、参考译名或同写编码名。品牌与库存规格的关系维护在 `web/data/stock-groups.mjs`。

提交前运行 `pnpm data:export` 和 `pnpm test`。配方的出处和适用许可见 [数据来源](database/licenses/SOURCES.md)。
