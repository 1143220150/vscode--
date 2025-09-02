# 起个变量名(xlx版)

一个智能的VS Code插件，可以将中文或其他语言的描述翻译成规范的英文变量名（使用前需要配置百度翻译API）。

## 描述

- 🌐 **智能翻译**: 使用百度翻译API将中文描述翻译成英文
- 🎯 **多种命名风格**: 支持camelCase、PascalCase、snake_case、kebab-case等命名风格
- 🖱️ **便捷操作**: 支持选中文本翻译和右键菜单操作
- ⚡ **快速插入**: 翻译结果可直接插入到编辑器中
- 📋 **剪贴板支持**: 自动复制变量名到剪贴板

## 使用

### 方法1: 选中文本翻译
1. 在编辑器中选中要翻译的文本（如："学生信息表"）
2. 右键选择 "xlx-翻译为变量名" 或使用命令面板
3. 选择喜欢的命名风格，插件会自动替换选中的文本

### 方法2: 输入框翻译
1. 打开命令面板 (`Ctrl+Shift+P`)
2. 输入 "xlx-翻译为变量名"
3. 在弹出的输入框中输入要翻译的文本
4. 选择命名风格，变量名会插入到当前光标位置

## 前提

使用前需要配置百度翻译API：

1. 访问 [百度翻译开放平台](https://fanyi-api.baidu.com/)
2. 注册开发者账号并开通"通用翻译API"服务
3. 获取APP ID和密钥

## 设置

在VS Code设置中配置以下选项：

* `variableNamer.baiduAppId`: 百度翻译API的APP ID
* `variableNamer.baiduSecretKey`: 百度翻译API的密钥
* `variableNamer.defaultNamingStyle`: 默认的变量命名风格

### 配置步骤：
1. 打开VS Code设置 (`Ctrl+Shift+P`)或者打开设置
2. 搜索 "xlx-翻译配置"
3. 填入您的百度翻译API凭据


## 命令

- `命令: xlx-翻译为变量名`: 翻译选中文本或输入的文本为变量名
- `命令: xlx-翻译配置`: 快速打开插件设置

## Release Notes

### 0.0.1

Initial release of Variable Namer extension with Baidu Translate API integration.

---

**Enjoy coding with better variable names!** 🚀
