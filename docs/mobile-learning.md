# 随身学习界面

手机页面入口为 `/mobile.html`，与桌面工作台分开。安卓安装包使用 Capacitor 封装此界面，支持 Android 7.0 及以上。

## 本地预览

运行 `npm run dev:mobile`，打开 `http://localhost:1432/mobile.html`。需要在同一局域网的手机上预览时，可运行 `npm run dev:mobile -- --host 0.0.0.0`，使用电脑的局域网地址访问此页面。手机需要能够访问电脑的该端口。

独立构建运行 `npm run build:mobile`，结果在 `dist-mobile/`，入口为 `mobile.html`。部署时需提供 HTTPS。开发服务器仅用于预览。

## 当前功能

- 学习：推荐目录、自建计划、模块层级、知识卡片、验收标准、资料链接、自查掌握。
- 练习：读取已导入客观题、单选/多选/判断/填空作答、离线判分、提交记录；配置模型后可生成并复核新题。
- 概览：各模块与总体进度、预设能力与实践建议；自建计划支持 AI 学习概况分析。
- 我的：学习记录 JSON 导入/导出、模型设置。凭据不放入学习记录文件。
- 自建计划支持空白创建与手动知识卡片 JSON 添加。网页端不创建桌面文件系统工作区。

## 数据与连接

网页预览使用独立浏览器存储，和桌面程序的数据中心不会自动同步。通过导出/导入学习记录迁移。导入会替换学习数据，并保留导入前快照；桌面端保存在数据中心备份中，网页端快照保存在 `ai-helper-before-learning-import` 存储项中。浏览器清理站点数据后本地记录会消失，需定期导出。

手机学习页复用桌面知识点和题目的稳定 ID，并沿用“自查掌握或习题达标即通过”的判定。学习记录包含电脑端的编码题与完成证据，手机仅显示概念题，不执行代码。

网页模式直接请求用户配置的模型服务，支持非流式 Chat Completions / Responses 返回文本；模型服务须允许浏览器跨域访问。安卓版本使用原生 HTTP 请求，无需浏览器跨域配置，模型地址必须为 HTTPS。生成和分析失败不会保存半成品。

安卓学习数据保存于应用本地存储，退出后保留；导出通过系统分享菜单保存 JSON 文件，导入通过文件选择器读取。卸载应用会删除应用存储，卸载前应导出记录。导入前快照保存在本机应用存储中。模型密钥仅在选择记住时保存，不包含在导出的学习记录内；应用已关闭系统自动备份。基础学习与已有客观题可以离线使用，生成题目与 AI 分析需要联网。当前不包含导师聊天和代码运行。

## 安卓打包

安装 Node.js 22+、JDK 21、Android SDK（platforms;android-36、build-tools;36.0.0、platform-tools）后，运行 `powershell -ExecutionPolicy Bypass -File scripts/build-android.ps1`。可通过 `-JavaHome`、`-AndroidSdk`、`-GradleCommand` 指定工具路径；脚本也识别本项目 `tmp/android-tools/` 下的本机构建工具。默认使用 Gradle 8.14.3。

脚本构建前端、同步原生项目、编译、对齐、签名并验证安装包，结果在 `output/releases/android/`。修改版本时同时增加 `android/app/build.gradle` 中的 versionCode 并修改 versionName。`-SkipBuild` 仅用于对已经编译好的 APK 签名。

签名密钥位于 `%LOCALAPPDATA%/AIHelperAndroidBuild/signing/ai-helper-mobile.jks`，密码使用 Windows 当前用户加密后保存于同目录的 `password.xml`。请保留密钥与原 Windows 用户环境，以便以后覆盖升级；加密密码文件不能直接迁移到其他用户或机器。签名密钥及安装包不提交到 Git 仓库。

安装时将 APK 传到手机后打开，按系统提示允许该来源安装应用。桌面端导出的学习记录可在“我的”页面导入，手机端导出后也可返回桌面端导入；导入采用替换，不进行自动合并。
