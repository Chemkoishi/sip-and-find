# 公开版配方数据库

`web/data/recipes.json` 是构建与修改的输入。每条保存配方 ID、名称组、双语名称、调制方法、杯型、原料及装饰、双语步骤、质量标记和来源信息。来源清单见 `source-manifest.json`。

```sh
pnpm data:export
```

此命令生成 `cocktails.sqlite`、酒名对照 CSV 和数据校验报告。SQLite 内含配方、名称、材料、调制方法、步骤、来源、库存规格和系列关系。`source_records` 每一行记录公开版配方的整理出处和版本信息。应用使用相同 JSON 数据生成离线查询模块。

新增配方时先查同名组。保留现有 ID，让收藏和备份继续指向原条目。用量缺失时标记待核对，保留来源写法。确认可公开发行的范围并提供原始出处，详见 [数据来源](licenses/SOURCES.md)。
