# 维护与发布

## 发布节奏

日常在 Issues 汇总安装故障、选材和评分问题、配方纠错与新增请求。优先处理无法启动、资料迁移和计量错误，再合入有出处的配方与交互改进。首发试用反馈可以沿用同一条置顶主题，后续版本用 Releases 公布完成项。

## 制作新版本

1. 更新 `package.json`、`android/app/build.gradle` 与 `CHANGELOG.md`。安卓的 `versionCode` 随版本递增，签名沿用既有密钥。
2. 运行 `pnpm test` 和 `pnpm build:web`。确认 Windows 窗口和手机宽度下的匹配、双语切换、详情返回、实验台与个人备份操作。
3. 在 Windows 构建 `pnpm build:windows` 与 `pnpm build:android`。需要旧版覆盖升级时，使用原签名测试。APK 可运行 `node scripts/verify-android.mjs` 核对签名、版本、库完整性和包内资源。
4. 使用 `Get-FileHash -Algorithm SHA256` 生成两个附件的校验值。Release 草稿上传 Windows ZIP、Android APK、校验文件和对应版本说明。
5. 检查正式标签与构建源码一致，上传完成后发布。打开公开下载页，核对附件、版本和公开可见性。

GitHub Actions 在推送和 Pull Request 时执行离线数据检查、单元测试和 Web 构建。官方 APK 的签名密钥由维护者在本地管理。
