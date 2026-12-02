# Android 安装与构建

## 安装发布包

下载发布页中的 `Sip-and-Find-v0.9.0-Android.apk`，传到设备后打开。Android 可能要求允许当前文件管理器安装 APK。最低版本为 Android 7.0（API 24）。

应用版本显示为 `0.9.0`，应用标识为 `com.sipandfind.app`。安卓内部版本码从 `40601` 增至 `40602`，可覆盖升级已安装的同签名版本。升级前可导出 JSON 备份。旧版只在 TheCocktailDB 中有记录的配方，其历史与收藏引用可能无法在公开版中打开。

## 本地开发

安装 Node.js 24、pnpm 11、JDK 21 和 Android SDK 36。使用 Android Studio 时，先运行以下命令，再打开 `android/`。

```sh
pnpm install --frozen-lockfile
pnpm android:sync
pnpm android:open
```

## Windows 上构建签名 APK

项目附带准备独立 Android SDK 与 JDK 的脚本。首次运行需下载工具链和 Gradle 依赖。

```powershell
pnpm install --frozen-lockfile
node scripts/setup-android-toolchain.mjs
pnpm build:android
node scripts/verify-android.mjs
```

输出位于 `release/`。构建脚本在首次本地打包时生成开发者自己的签名材料。已有签名的维护者可把 `SIP_ANDROID_SIGNING_DIR` 指向私下保存 `android-release.p12` 和 `android-release-password.txt` 的目录，沿用同一签名升级。密钥和密码应备份至私有位置。本地自行签名的包适合新安装或使用自有签名迭代。
