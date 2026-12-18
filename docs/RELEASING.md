# 维护与发布

## 发布节奏

日常在 Issues 汇总安装故障、选材和评分问题、配方纠错与新增请求。优先处理无法启动、资料迁移和计量错误，再合入有出处的配方与交互改进。首发试用反馈可以沿用同一条置顶主题，后续版本用 Releases 公布完成项。

## 版本编号

日常代码改动和测试通过分支提交。收到项目所有者明确的版本更新指令后，再调整软件版本号和安卓内部版本码，并按需求制作安装包。常规版本默认顺延补丁号。调整次版本号或主版本号前，先与项目所有者确认。安装包、应用显示版本和 GitHub 发布标签使用同一个版本号。

安卓 `versionCode` 从上一个正式版继续递增。公开版 `v0.9.4` 使用 `40609`，`v0.9.5` 使用 `40610`。较早练习迭代分支的 `0.9.5`、`0.9.6` 是内部试验，此后按 GitHub 正式发布记录顺延。沿用既有应用标识与发布签名，以支持同签名覆盖升级。

## 版本分支

每个版本建立独立分支，例如 `release/v0.9.2`。从 `main` 开始，或在前一版本仍在审阅时从该版本分支继续。把代码和版本编号提交到新分支，在针对基线分支的 Pull Request 中记录验证结果。发布标签指向实际构建和验证的源码提交。

## 制作新版本

1. 更新 `package.json`、`android/app/build.gradle` 与 `CHANGELOG.md`。对照上一版确定安卓内部版本码。
2. 运行 `pnpm test` 和 `pnpm build:web`。确认 Windows 窗口和手机宽度下的匹配、双语切换、详情返回、实验台与个人备份操作。
3. 在 Windows 构建 `pnpm build:windows` 与 `pnpm build:android`。核对 Windows EXE 文件属性、Android `versionName`、`versionCode` 和签名。APK 可运行 `node scripts/verify-android.mjs` 检查签名、版本、库完整性和包内资源。
4. 使用 `Get-FileHash -Algorithm SHA256` 生成两个附件的校验值。Release 草稿上传 Windows ZIP、Android APK、校验文件和对应版本说明。
5. 检查正式标签与构建源码一致，上传完成后发布。打开公开下载页，核对附件、版本和公开可见性。

GitHub Actions 在推送和 Pull Request 时执行离线数据检查、单元测试和 Web 构建。官方 APK 的签名密钥由维护者在本地管理。
