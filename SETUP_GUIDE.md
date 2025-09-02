# Variable Namer 设置指南

## 快速开始

### 1. 获取百度翻译API凭据

1. **注册百度账号**
   - 访问 [百度翻译开放平台](https://fanyi-api.baidu.com/)
   - 使用百度账号登录（没有账号的话先注册一个）

2. **申请开发者资格**
   - 点击"管理控制台"
   - 选择"个人开发者"并填写相关信息
   - 上传身份证照片完成实名认证

3. **开通翻译服务**
   - 在控制台中选择"开通服务"
   - 选择"通用翻译API"
   - 填写应用名称（如"Variable Namer"）
   - 选择"标准版"（免费）
   - 提交申请（通常立即审核通过）

4. **获取API凭据**
   - 在"开发者信息"页面找到您的**APP ID**
   - 在"密钥管理"页面找到您的**密钥**

### 2. 配置VS Code插件

1. **安装插件**
   - 按 `F5` 运行调试（或按 `Ctrl+Shift+P` 输入 `Debug: Start Debugging`）
   - 这将打开一个新的VS Code窗口，插件已经加载

2. **配置API凭据**
   - 在新窗口中按 `Ctrl+,` 打开设置
   - 搜索 "Variable Namer"
   - 填入您的**APP ID**和**密钥**

### 3. 开始使用

#### 方法1: 选中文本翻译
```javascript
// 选中下面的中文注释，右键选择 "Translate to Variable Name"
// 用户登录状态
let userLoginStatus;

// 数据库连接配置
const databaseConnectionConfig = {};
```

#### 方法2: 命令面板翻译
1. 按 `Ctrl+Shift+P` 打开命令面板
2. 输入 "Translate to Variable Name"
3. 在输入框中输入："文件上传进度"
4. 选择命名风格，变量名将插入到光标位置

## 支持的命名风格

| 风格 | 示例 | 适用场景 |
|-----|------|----------|
| camelCase | `userLoginStatus` | JavaScript, TypeScript, Java |
| PascalCase | `UserLoginStatus` | C#, TypeScript类名 |
| snake_case | `user_login_status` | Python, Ruby |
| kebab-case | `user-login-status` | CSS, HTML属性 |

## 常见问题

### Q: API调用失败怎么办？
A: 检查以下几点：
- APP ID和密钥是否正确
- 网络连接是否正常
- 百度翻译API服务是否已开通

### Q: 翻译结果不满意？
A: 可以尝试：
- 使用更具体的描述
- 手动选择不同的命名风格
- 在翻译结果基础上进行微调

### Q: 如何快速切换命名风格？
A: 可以在设置中修改默认命名风格，或每次翻译时手动选择。

## 开发建议

- 变量名应该清晰表达其用途
- 保持项目内命名风格的一致性
- 避免使用缩写，除非是行业通用的缩写
