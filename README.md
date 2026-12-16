# AI Helper

[[https://img.shields.io/badge/version-19.2.0-blue.svg]](docs/releases/19.2.0.md)
[[https://img.shields.io/badge/License-MIT-green.svg]](LICENSE)
[[https://img.shields.io/badge/Tauri%202%20%7C%20Rust%20%7C%20Vue%203%20%7C%20Capacitor%208-orange.svg]](#技术栈)
[[https://img.shields.io/badge/tests-443%20passed-brightgreen.svg]](#测试与验证)

**AI Helper** 是一个本地优先（Local-First）的跨端 AI 科研学习与编码练习工作台，衍生自开源算法竞赛工作台 [ACM Helper](https://github.com/EthanLiamOliverFelix/ACM-Helper)。项目采用 **Rust + Tauri 2 + Vue 3 + TypeScript** 构建 Windows 桌面端，并通过 **Capacitor 8** 封装 Android 随身学习端，覆盖从体系化知识梳理、客观题自测到本地 Python / PyTorch 编码练习的完整科研学习闭环。

> 建议在此处补充 1–2 张界面截图（例如：`[docs/assets/desktop-preview.png]` 与 `[docs/assets/mobile-preview.png]`），方便访问者直观了解界面效果。

## 核心亮点

- **体系化 AI 科研知识图谱（893 个稳定 ID 知识点）**：覆盖深度学习基础、后训练总览（SFT / 偏好优化 / RLHF）、YOLO 目标检测实战以及独立的 **E13「VLA 与具身智能」**选学进阶专题；支持按常见缩写（RNN、LSTM、MLP、FFN、SFT 等）检索，学习进度按稳定 ID 持久关联。
- **本地 Python 环境集成与断言式编码练习**：桌面端自动发现本机 Conda 环境与项目 `.venv` / `venv`，内置终端（`xterm.js` + `portable-pty`）自动激活所选解释器且不修改系统 PowerShell 配置；内置 **PyTorch Tensor 基础** 6 项核心编码练习（张量创建、维度变换、广播、矩阵乘法、自动微分、参数更新），通过本地断言校验结果。
- **上下文感知 AI 科研导师**：桌面端可结合当前知识节点、编辑器代码及本地运行结果提供启发式辅导；同时支持完全离线阅读教程、运行断言与客观题判分，不强依赖模型配置。
- **桌面 + Android 跨端随身学习与凭据隔离**：移动端（Android 7.0+ / Web `/mobile.html`）提供知识卡片、客观题离线判分、AI 组题与进度概览；桌面与移动端通过学习记录 JSON 快照互导迁移（导入前自动保留备份快照），模型 API 密钥仅本地隔离保存，绝不随学习记录导出。
- **工程化与数据隔离**：独立应用标识（桌面 `com.aihelper.desktop` / 移动 `com.aihelper.mobile`）与独立数据中心（`%APPDATA%\com.aihelper.desktop`），与 ACM Helper 完全隔离；配套 **443 项自动化测试**（Vitest + Cargo Test）。

## 功能概览

| 平台 | 核心能力 | 当前定位与边界 |
| :--- | :--- | :--- |
| **Windows 桌面端** (`Tauri 2`) | 推荐目录与自建计划、Monaco 编辑器 + 教程分栏、Conda / `.venv` 自动发现与终端激活、PyTorch Tensor 编码断言练习、AI 科研导师、本地数据中心与备份 | 面向 Windows 桌面开发与编码实践；E13 等进阶专题目前为含验收标准与官方资料链接的清单式大纲 |
| **Android / Web 随身端** (`Capacitor 8`) | 推荐目录与知识卡片自查、客观题（单选/多选/判断/填空）离线判分与提交记录、配置模型后生成与复核新题、模块进度概览、JSON 快照导入/导出 | 入口为 `/mobile.html`，专注碎片化概念学习与客观题巩固，不含代码执行与导师聊天 |

## 技术栈

- **前端与编辑器**：Vue 3、TypeScript、Vite 6、Pinia、Monaco Editor、xterm.js、KaTeX、PDF.js、WASM 代码格式化（Ruff / Clang-Format）
- **桌面端后端**：Rust (Edition 2021)、Tauri 2、`portable-pty`、`tokio`、`reqwest`、`pdf-extract`
- **移动端封装**：Capacitor 8（Android 7.0+，原生 HTTP 请求，无需浏览器跨域配置）
- **测试框架**：Vitest（前端与逻辑单测）、`cargo test`（Rust 核心库与 Conda 环境集成测试）

## 快速开始

### 环境要求

- **桌面端开发**：Node.js 22+、Rust 工具链（Cargo）、Windows 环境（编码练习需本地 Python 环境已安装 PyTorch）
- **Android 打包（可选）**：JDK 21、Android SDK（`platforms;android-36`、`build-tools;36.0.0`、`platform-tools`）、Gradle 8.14.3

### 桌面端开发与构建

```bash
# 安装依赖
npm install

# 启动桌面端开发模式（Vite 端口 1430 + Tauri 窗口）
npm run tauri dev

# 前端类型检查与生产构建
npm run build
```

### 随身学习端（Web 预览与 Android 打包）

```bash
# 本地预览手机端界面（http://localhost:1432/mobile.html）
npm run dev:mobile

# 局域网手机访问预览
npm run dev:mobile -- --host 0.0.0.0

# 构建移动端并同步至 Capacitor Android 工程
npm run android:sync
```

Windows 下可使用内置脚本一键完成前端构建、同步、编译、对齐与签名（产物输出至 `output/releases/android/`）：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-android.ps1
```

## 测试与验证

```bash
# 运行前端与核心逻辑测试（Vitest）
npm test

# 运行 Rust 后端单元测试
cargo test --manifest-path src-tauri/Cargo.toml --lib

# （可选，需本机已安装 Conda）运行真实 Conda 发现与终端激活集成测试
cargo test --manifest-path src-tauri/Cargo.toml --lib local_conda_discovery_and_terminal_activation -- --ignored
```

## 文档索引

- [19.2.0 版本说明](docs/releases/19.2.0.md)：新增 E13「VLA 与具身智能」、YOLO 实战与后训练总览
- [课程覆盖审查](docs/curriculum-coverage-review.md)：知识目录覆盖情况与后续演进建议
- [随身学习界面说明](docs/mobile-learning.md)：移动端功能、JSON 快照迁移、隐私隔离与 Android 签名打包流程
- [科研学习首版设计](docs/科研学习首版.md)：PyTorch Tensor 练习、Conda 环境发现与数据隔离机制
- [科研教程与训练工作台](docs/科研教程与训练工作台.md)：技能树、实验与导师交互设计

## 许可协议

本项目采用 [MIT License](LICENSE) 开源。
