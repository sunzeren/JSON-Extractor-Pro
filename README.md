# JSON Extractor Pro (高性能混合文本 JSON 提取器)

JSON Extractor Pro 是一个专为开发人员设计的 Web 工具，旨在解决从“脏数据”（如服务器日志、混合文本、双重转义字符串）中提取、清洗和格式化 JSON 的痛点。

它采用了激进的**三级扫描策略 (Triple-Pass Scanning)**，能够穿透复杂的日志层级，精准定位并还原 JSON 结构。

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/React-18-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)

## 🚀 核心痛点解决

你是否遇到过以下场景？
*   从 Java/Nginx 日志中复制出 `2023-01-01 INFO request==>{\"data\": \"...\"}`，却无法直接格式化。
*   JSON 被包裹在字符串中，甚至被多次转义（`\\\\"`）。
*   日志被截断，或者包含了 Python 风格的 `None` / `True`。

**JSON Extractor Pro** 通过点击交互，自动识别光标上下文的 JSON 结构，自动反转义并格式化展示。

## ✨ 主要功能

### 1. 🔍 三级扫描算法 (Triple-Pass Scanning)
这是本项目的核心引擎 (`utils/jsonScanner.ts`)，包含三种扫描模式以应对不同程度的脏数据：

1.  **Standard Pass (标准模式)**: 识别标准的 JSON 结构。
2.  **Dirty Pass (容错模式)**: 放宽对引号和转义符的检查，适应非标准日志格式。
3.  **Brute Force Pass (强力模式)**: **(最强特性)** 忽略所有引号和字符串上下文，仅根据 `{` `}` `[` `]` 的堆栈平衡进行匹配。这使得工具能够从 `params==>"{ \"key\": 123 }"` 这种深层嵌套的字符串中直接提取出 JSON 骨架。

### 2. ⚡️ 高性能交互
*   **零卡顿输入**: 使用原生 `<textarea>` 处理 MB 级别的大文本。
*   **虚拟高亮层**: 采用 Backdrop 架构，将语法高亮与编辑层分离，确保输入流畅度。
*   **智能定位**: 点击文本任意位置，算法自动向前后扩展，寻找最小的合法 JSON 闭环。

### 3. 🛠 强大的后处理
*   **自动反转义 (Auto-Unescape)**: 自动识别并修复被转义的 JSON（如 `{\"a\":1}` -> `{"a":1}`）。
*   **多种视图**:
    *   **Formatted**: 漂亮的缩进格式化（支持红蓝配色语法高亮）。
    *   **Compact**: 单行压缩模式，方便再次复制到日志搜索框。
    *   **Raw**: 原始提取片段。
*   **AI 辅助修复**: 集成 Google Gemini API，当提取的 JSON 结构破损（如截断或缺少引号）时，一键智能修复。

### 4. 🎨 现代化 UI
*   **Clean Theme**: 纯白/深灰配色，专业 IDE 风格的视觉体验。
*   **响应式布局**: 左右分栏设计，左侧输入，右侧实时预览。

## 🛠 技术栈

*   **Core**: React 18, TypeScript
*   **Styling**: Tailwind CSS
*   **Icons**: Lucide React
*   **AI Integration**: Google GenAI SDK (Gemini 2.5 Flash)
*   **Build**: ES Modules (可在现代浏览器直接运行)

## 📦 项目结构

```
├── index.html                  # 入口与 Tailwind/ImportMap 配置
├── index.tsx                   # React 挂载点
├── App.tsx                     # 主布局与状态管理
├── types.ts                    # TypeScript 类型定义
├── utils/
│   └── jsonScanner.ts          # 核心算法：三级扫描与提取逻辑
├── components/
│   └── FloatingJsonWindow.tsx  # 右侧悬浮窗：展示、高亮、压缩与修复
└── services/
    └── geminiService.ts        # Google Gemini AI 服务集成
```

## 🚀 快速开始

本项目设计为可以直接在浏览器中通过 ES Modules 运行，也可以通过构建工具运行。

1.  **配置 API Key (可选)**:
    如果需要使用 AI 修复功能，请确保你的环境中配置了 `API_KEY` (Gemini API)。

2.  **启动开发服务器**:
    由于使用了 ES Modules，你需要一个本地静态服务器。
    ```bash
    # 使用 npx serve
    npx serve .
    
    # 或者使用 Python
    python3 -m http.server 3000
    ```

3.  **使用**:
    *   打开浏览器访问 `http://localhost:3000`。
    *   粘贴任意包含 JSON 的乱序文本/日志。
    *   点击文本中的任意 JSON 关键部位（如 `{`, `}`, 或 key/value）。
    *   右侧面板将自动弹出并展示提取结果。

## 📝 典型测试用例

尝试复制以下文本到工具中进行测试：

```text
2025-12-15 INFO - request==>class Controller:method; params==>[{\"client\":{\"model\":\"PJA110\",\"platform\":\"android\"},\"data\":{\"id\":123}}]; response==>success
```

点击 `"client"` 或 `"model"`，工具将自动提取出：
```json
{
  "client": {
    "model": "PJA110",
    "platform": "android"
  },
  "data": {
    "id": 123
  }
}
```

---

**JSON Extractor Pro** - 让日志分析变得优雅。
