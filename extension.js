const vscode = require('vscode');
const axios = require('axios');
const md5 = require('md5');

/**
 * 百度翻译API服务类
 */
class BaiduTranslateService {
    constructor(appId, secretKey) {
        this.appId = appId;
        this.secretKey = secretKey;
        this.baseUrl = 'https://fanyi-api.baidu.com/api/trans/vip/translate';
    }

    /**
     * 翻译文本
     * @param {string} text 要翻译的文本
     * @param {string} from 源语言
     * @param {string} to 目标语言
     * @returns {Promise<string>} 翻译结果
     */
    async translate(text, from = 'auto', to = 'en') {
        const salt = Date.now();
        const sign = this.generateSign(text, salt);

        try {
            const response = await axios.get(this.baseUrl, {
                params: {
                    q: text,
                    from: from,
                    to: to,
                    appid: this.appId,
                    salt: salt,
                    sign: sign
                },
                timeout: 10000
            });

            if (response.data.error_code) {
                throw new Error(`翻译错误: ${response.data.error_msg || '未知错误'}`);
            }

            return response.data.trans_result[0]?.dst || text;
        } catch (error) {
            throw new Error(`翻译失败: ${error.message}`);
        }
    }

    /**
     * 生成签名
     * @param {string} query 查询文本
     * @param {number} salt 随机数
     * @returns {string} MD5签名
     */
    generateSign(query, salt) {
        const str = this.appId + query + salt + this.secretKey;
        return md5(str);
    }
}

/**
 * 有道翻译API服务类
 */
class YoudaoTranslateService {
    constructor(appId, secretKey) {
        this.appId = appId;
        this.secretKey = secretKey;
        this.baseUrl = 'https://openapi.youdao.com/api';
    }

    /**
     * 翻译文本
     * @param {string} text 要翻译的文本
     * @param {string} from 源语言
     * @param {string} to 目标语言
     * @returns {Promise<string>} 翻译结果
     */
    async translate(text, from = 'auto', to = 'en') {
        const salt = Date.now();
        const curtime = Math.round(new Date().getTime() / 1000);
        const sign = this.generateSign(text, salt, curtime);

        try {
            const response = await axios.get(this.baseUrl, {
                params: {
                    q: text,
                    from: from,
                    to: to,
                    appKey: this.appId,
                    salt: salt,
                    sign: sign,
                    signType: 'v3',
                    curtime: curtime
                },
                timeout: 10000
            });

            if (response.data.errorCode !== '0') {
                throw new Error(`翻译错误: ${this.getErrorMessage(response.data.errorCode)}`);
            }

            return response.data.translation?.[0] || text;
        } catch (error) {
            throw new Error(`翻译失败: ${error.message}`);
        }
    }

    /**
     * 生成签名
     * @param {string} query 查询文本
     * @param {number} salt 随机数
     * @param {number} curtime 当前时间戳
     * @returns {string} SHA256签名
     */
    generateSign(query, salt, curtime) {
        const crypto = require('crypto');
        const input = query.length <= 20 ? query : query.substring(0, 10) + query.length + query.substring(query.length - 10);
        const str = this.appId + input + salt + curtime + this.secretKey;
        return crypto.createHash('sha256').update(str).digest('hex');
    }

    /**
     * 获取错误信息
     * @param {string} errorCode 错误码
     * @returns {string} 错误信息
     */
    getErrorMessage(errorCode) {
        const errorMessages = {
            '101': '缺少必填的参数',
            '102': '不支持的语言类型',
            '103': '翻译文本过长',
            '104': '不支持的API类型',
            '105': '不支持的签名类型',
            '106': '不支持的响应类型',
            '107': '不支持的传输加密类型',
            '108': 'appKey无效',
            '109': 'batchLog格式不正确',
            '110': '无相关服务的有效实例',
            '111': '开发者账号无效',
            '201': '解密失败',
            '202': '签名检验失败',
            '203': '访问IP地址不在可访问IP列表',
            '301': '辞典查询失败',
            '302': '翻译查询失败',
            '303': '服务端的其它异常',
            '401': '账户已经欠费',
            '411': '访问频率受限',
        };
        return errorMessages[errorCode] || `未知错误(${errorCode})`;
    }
}

/**
 * 腾讯翻译API服务类
 */
class TencentTranslateService {
    constructor(secretId, secretKey) {
        this.secretId = secretId;
        this.secretKey = secretKey;
        this.baseUrl = 'https://tmt.tencentcloudapi.com';
        this.service = 'tmt';
        this.version = '2018-03-21';
        this.region = 'ap-guangzhou';
    }

    /**
     * 翻译文本
     * @param {string} text 要翻译的文本
     * @param {string} from 源语言
     * @param {string} to 目标语言
     * @returns {Promise<string>} 翻译结果
     */
    async translate(text, from = 'auto', to = 'en') {
        const timestamp = Math.floor(Date.now() / 1000);
        
        // 腾讯云API语言代码映射
        const langMap = {
            'auto': 'auto',
            'zh': 'zh',
            'en': 'en',
            'ja': 'ja',
            'ko': 'ko',
            'fr': 'fr',
            'es': 'es',
            'de': 'de'
        };
        
        const sourceText = langMap[from] || 'auto';
        const targetText = langMap[to] || 'en';

        try {
            const payload = {
                SourceText: text,
                Source: sourceText,
                Target: targetText,
                ProjectId: 0
            };

            const headers = {
                'Content-Type': 'application/json',
                'Host': 'tmt.tencentcloudapi.com',
                'X-TC-Action': 'TextTranslate',
                'X-TC-Version': this.version,
                'X-TC-Timestamp': timestamp,
                'X-TC-Region': this.region
            };

            // 生成签名
            const authorization = this.generateSign(headers, JSON.stringify(payload), timestamp);
            headers['Authorization'] = authorization;

            const response = await axios.post(this.baseUrl, payload, {
                headers: headers,
                timeout: 10000
            });

            if (response.data.Response.Error) {
                throw new Error(`翻译错误: ${response.data.Response.Error.Message}`);
            }

            return response.data.Response.TargetText || text;
        } catch (error) {
            throw new Error(`翻译失败: ${error.message}`);
        }
    }

    /**
     * 生成腾讯云API v3签名
     * @param {Object} headers 请求头
     * @param {string} payload 请求体
     * @param {number} timestamp 时间戳
     * @returns {string} 签名字符串
     */
    generateSign(headers, payload, timestamp) {
        const crypto = require('crypto');
        
        // 1. 拼接规范请求串
        const httpRequestMethod = 'POST';
        const canonicalUri = '/';
        const canonicalQueryString = '';
        const canonicalHeaders = 'content-type:application/json\nhost:tmt.tencentcloudapi.com\n';
        const signedHeaders = 'content-type;host';
        const hashedRequestPayload = crypto.createHash('sha256').update(payload).digest('hex');
        const canonicalRequest = `${httpRequestMethod}\n${canonicalUri}\n${canonicalQueryString}\n${canonicalHeaders}\n${signedHeaders}\n${hashedRequestPayload}`;

        // 2. 拼接待签名字符串
        const algorithm = 'TC3-HMAC-SHA256';
        const date = new Date(timestamp * 1000).toISOString().split('T')[0];
        const credentialScope = `${date}/${this.service}/tc3_request`;
        const hashedCanonicalRequest = crypto.createHash('sha256').update(canonicalRequest).digest('hex');
        const stringToSign = `${algorithm}\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`;

        // 3. 计算签名
        const kDate = crypto.createHmac('sha256', `TC3${this.secretKey}`).update(date).digest();
        const kService = crypto.createHmac('sha256', kDate).update(this.service).digest();
        const kSigning = crypto.createHmac('sha256', kService).update('tc3_request').digest();
        const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

        // 4. 拼接Authorization
        return `${algorithm} Credential=${this.secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    }
}

/**
 * 变量命名工具类
 */
class VariableNamer {
    /**
     * 将文本转换为指定命名风格的变量名
     * @param {string} text 输入文本
     * @param {string} style 命名风格
     * @returns {string} 格式化后的变量名
     */
    static formatVariableName(text, style = 'camelCase') {
        // 清理文本，移除特殊字符，保留字母数字和空格
        const cleaned = text.replace(/[^\w\s\u4e00-\u9fa5]/g, ' ')
                            .replace(/\s+/g, ' ')
                            .trim();

        // 分割单词
        const words = cleaned.split(/\s+/)
                             .filter(word => word.length > 0)
                             .map(word => word.toLowerCase());

        if (words.length === 0) return text;

        switch (style) {
            case 'camelCase':
                return words[0] + words.slice(1).map(word => 
                    word.charAt(0).toUpperCase() + word.slice(1)
                ).join('');

            case 'PascalCase':
                return words.map(word => 
                    word.charAt(0).toUpperCase() + word.slice(1)
                ).join('');

            case 'snake_case':
                return words.join('_');

            case 'kebab-case':
                return words.join('-');

            default:
                return words.join('');
        }
    }

    /**
     * 生成多种命名风格的变量名
     * @param {string} text 输入文本
     * @returns {Object} 包含各种命名风格的对象
     */
    static generateAllStyles(text) {
        return {
            camelCase: this.formatVariableName(text, 'camelCase'),
            PascalCase: this.formatVariableName(text, 'PascalCase'),
            snake_case: this.formatVariableName(text, 'snake_case'),
            'kebab-case': this.formatVariableName(text, 'kebab-case')
        };
    }
}

/**
 * 获取配置
 */
function getConfiguration() {
    const config = vscode.workspace.getConfiguration('variableNamer');
    return {
        // 百度翻译配置
        baiduAppId: config.get('baiduAppId', ''),
        baiduSecretKey: config.get('baiduSecretKey', ''),
        // 有道翻译配置
        youdaoAppId: config.get('youdaoAppId', ''),
        youdaoSecretKey: config.get('youdaoSecretKey', ''),
        // 腾讯翻译配置
        tencentSecretId: config.get('tencentSecretId', ''),
        tencentSecretKey: config.get('tencentSecretKey', ''),
        // 翻译引擎选择
        translateEngine: config.get('translateEngine', 'baidu'),
        // 默认命名风格
        defaultStyle: config.get('defaultNamingStyle', 'camelCase')
    };
}

/**
 * 获取翻译服务实例
 */
function getTranslateService() {
    const config = getConfiguration();
    
    if (config.translateEngine === 'youdao') {
        if (!config.youdaoAppId || !config.youdaoSecretKey) {
            throw new Error('请先配置有道翻译API凭据');
        }
        return new YoudaoTranslateService(config.youdaoAppId, config.youdaoSecretKey);
    } else if (config.translateEngine === 'tencent') {
        if (!config.tencentSecretId || !config.tencentSecretKey) {
            throw new Error('请先配置腾讯翻译API凭据');
        }
        return new TencentTranslateService(config.tencentSecretId, config.tencentSecretKey);
    } else {
        if (!config.baiduAppId || !config.baiduSecretKey) {
            throw new Error('请先配置百度翻译API凭据');
        }
        return new BaiduTranslateService(config.baiduAppId, config.baiduSecretKey);
    }
}

/**
 * 检查API配置是否完整
 */
function checkApiConfiguration() {
    const config = getConfiguration();
    const engine = config.translateEngine;
    
    if (engine === 'youdao') {
        if (!config.youdaoAppId || !config.youdaoSecretKey) {
            vscode.window.showErrorMessage(
                '请在设置中配置有道翻译API凭据。',
                '打开设置'
            ).then(selection => {
                if (selection === '打开设置') {
                    vscode.commands.executeCommand('workbench.action.openSettings', 'variableNamer');
                }
            });
            return false;
        }
    } else if (engine === 'tencent') {
        if (!config.tencentSecretId || !config.tencentSecretKey) {
            vscode.window.showErrorMessage(
                '请在设置中配置腾讯翻译API凭据。',
                '打开设置'
            ).then(selection => {
                if (selection === '打开设置') {
                    vscode.commands.executeCommand('workbench.action.openSettings', 'variableNamer');
                }
            });
            return false;
        }
    } else {
        if (!config.baiduAppId || !config.baiduSecretKey) {
            vscode.window.showErrorMessage(
                '请在设置中配置百度翻译API凭据。',
                '打开设置'
            ).then(selection => {
                if (selection === '打开设置') {
                    vscode.commands.executeCommand('workbench.action.openSettings', 'variableNamer');
                }
            });
            return false;
        }
    }
    return true;
}

/**
 * 翻译并生成变量名
 * @param {string} text 要翻译的文本
 */
async function translateAndGenerateVariableName(text) {
    if (!checkApiConfiguration()) return;

    try {
        const translator = getTranslateService();
        const config = getConfiguration();
        const engineNames = {
            'baidu': '百度翻译',
            'youdao': '有道翻译',
            'tencent': '腾讯翻译'
        };
        const engineName = engineNames[config.translateEngine] || '百度翻译';

        // 显示进度
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: `正在使用${engineName}生成变量名...`,
            cancellable: false
        }, async (progress) => {
            progress.report({ increment: 30, message: "正在翻译文本..." });
            
            // 翻译文本
            const translatedText = await translator.translate(text, 'auto', 'en');
            
            progress.report({ increment: 40, message: "正在生成变量名..." });
            
            // 生成各种命名风格
            const variableNames = VariableNamer.generateAllStyles(translatedText);
            
            progress.report({ increment: 30, message: "完成！" });
            
            // 显示选择界面
            const styleDescriptions = {
                'camelCase': '驼峰命名法',
                'PascalCase': '帕斯卡命名法', 
                'snake_case': '下划线命名法',
                'kebab-case': '短横线命名法'
            };
            
            const items = Object.entries(variableNames).map(([style, name]) => ({
                label: name,
                description: styleDescriptions[style] || style,
                detail: `${styleDescriptions[style] || style}风格的变量名`
            }));

            const selected = await vscode.window.showQuickPick(items, {
                placeHolder: '选择变量命名风格',
                title: `为 "${text}" 选择变量命名风格`
            });

            if (selected) {
                // 将选择的变量名插入到当前位置
                const editor = vscode.window.activeTextEditor;
                if (editor) {
                    const selection = editor.selection;
                    await editor.edit(editBuilder => {
                        if (selection.isEmpty) {
                            editBuilder.insert(selection.start, selected.label);
                        } else {
                            editBuilder.replace(selection, selected.label);
                        }
                    });
                } else {
                    // 如果没有活动编辑器，复制到剪贴板
                    await vscode.env.clipboard.writeText(selected.label);
                    vscode.window.showInformationMessage(`变量名 "${selected.label}" 已复制到剪贴板！`);
                }
            }
        });

    } catch (error) {
        vscode.window.showErrorMessage(`生成变量名失败: ${error.message}`);
    }
}

/**
 * 插件激活函数
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
    console.log('Variable Namer extension is now active!');

    // 创建主面板webview提供器
    const mainProvider = new MainViewProvider(context.extensionUri);

    // 注册webview提供器
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('variable-namer-main', mainProvider)
    );

    // 注册翻译命令
    const translateCommand = vscode.commands.registerCommand('variable-namer.translateToVariable', async () => {
        const editor = vscode.window.activeTextEditor;
        let textToTranslate = '';

        if (editor && !editor.selection.isEmpty) {
            // 如果有选中文本，使用选中的文本
            textToTranslate = editor.document.getText(editor.selection);
        } else {
            // 否则提示用户输入
            textToTranslate = await vscode.window.showInputBox({
                prompt: '请输入要翻译为变量名的文本',
                placeHolder: '例如：用户名，数据库连接，文件上传...'
            });
        }

        if (textToTranslate) {
            await translateAndGenerateVariableName(textToTranslate.trim());
        }
    });

    // 注册设置命令
    const settingsCommand = vscode.commands.registerCommand('variable-namer.openSettings', () => {
        vscode.commands.executeCommand('workbench.action.openSettings', 'variableNamer');
    });

    // 注册刷新配置命令
    const refreshConfigCommand = vscode.commands.registerCommand('variable-namer.refreshConfig', () => {
        if (mainProvider._view) {
            mainProvider._loadConfiguration();
            vscode.window.showInformationMessage('配置已刷新！');
        }
    });

    context.subscriptions.push(translateCommand, settingsCommand, refreshConfigCommand);

    // 显示欢迎消息
    vscode.window.showInformationMessage(
        '变量命名器插件已激活！您可以在活动栏中找到配置面板。',
        '打开配置面板'
    ).then(selection => {
        if (selection === '打开配置面板') {
            vscode.commands.executeCommand('workbench.view.extension.variable-namer-activity-bar');
        }
    });
}

/**
 * 主面板Webview提供器（合并配置中心和智能翻译）
 */
class MainViewProvider {
    constructor(extensionUri) {
        this._extensionUri = extensionUri;
    }

    resolveWebviewView(webviewView, _context, _token) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        // 处理来自webview的消息
        webviewView.webview.onDidReceiveMessage(
            async data => {
                switch (data.type) {
                    case 'saveConfig':
                        await this._saveConfiguration(data.config);
                        break;
                    case 'testTranslation':
                        await this._testTranslation(data.text);
                        break;
                    case 'translate':
                        await this._handleTranslation(data.text, data.from, data.to);
                        break;
                    case 'loadConfig':
                        this._loadConfiguration();
                        break;
                    case 'copyToClipboard':
                        vscode.env.clipboard.writeText(data.text);
                        vscode.window.showInformationMessage(`已复制: ${data.text}`);
                        break;
                }
            }
        );

        // 初始加载配置
        this._loadConfiguration();
    }

    /**
     * 保存配置
     */
    async _saveConfiguration(config) {
        const workspaceConfig = vscode.workspace.getConfiguration('variableNamer');
        
        try {
            await workspaceConfig.update('translateEngine', config.translateEngine, true);
            await workspaceConfig.update('baiduAppId', config.baiduAppId, true);
            await workspaceConfig.update('baiduSecretKey', config.baiduSecretKey, true);
            await workspaceConfig.update('youdaoAppId', config.youdaoAppId, true);
            await workspaceConfig.update('youdaoSecretKey', config.youdaoSecretKey, true);
            await workspaceConfig.update('tencentSecretId', config.tencentSecretId, true);
            await workspaceConfig.update('tencentSecretKey', config.tencentSecretKey, true);
            await workspaceConfig.update('defaultNamingStyle', config.defaultStyle, true);
            
            vscode.window.showInformationMessage('配置保存成功！');
            
            // 通知webview配置已保存
            this._view.webview.postMessage({
                type: 'configSaved',
                success: true
            });
        } catch (error) {
            vscode.window.showErrorMessage(`保存配置失败: ${error.message}`);
            this._view.webview.postMessage({
                type: 'configSaved',
                success: false,
                error: error.message
            });
        }
    }

    /**
     * 加载配置
     */
    _loadConfiguration() {
        const config = getConfiguration();
        
        this._view.webview.postMessage({
            type: 'configLoaded',
            config: {
                translateEngine: config.translateEngine,
                baiduAppId: config.baiduAppId,
                baiduSecretKey: config.baiduSecretKey,
                youdaoAppId: config.youdaoAppId,
                youdaoSecretKey: config.youdaoSecretKey,
                tencentSecretId: config.tencentSecretId,
                tencentSecretKey: config.tencentSecretKey,
                defaultStyle: config.defaultStyle
            }
        });
    }

    /**
     * 测试翻译功能
     */
    async _testTranslation(text) {
        const config = getConfiguration();
        const engineNames = {
            'baidu': '百度翻译',
            'youdao': '有道翻译',
            'tencent': '腾讯翻译'
        };
        const engineName = engineNames[config.translateEngine] || '百度翻译';
        
        try {
            const translator = getTranslateService();
            const translatedText = await translator.translate(text, 'auto', 'en');
            const variableNames = VariableNamer.generateAllStyles(translatedText);
            
            this._view.webview.postMessage({
                type: 'testResult',
                success: true,
                data: {
                    originalText: text,
                    translatedText: translatedText,
                    variableNames: variableNames,
                    engine: engineName
                }
            });
        } catch (error) {
            this._view.webview.postMessage({
                type: 'testResult',
                success: false,
                error: error.message
            });
        }
    }

    /**
     * 检测文本语言
     */
    _detectLanguage(text) {
        // 简单检测：包含中文字符则判断为中文
        const chineseRegex = /[\u4e00-\u9fa5]/;
        return chineseRegex.test(text) ? 'zh' : 'en';
    }

    /**
     * 处理翻译请求
     */
    async _handleTranslation(text, from, to) {
        const config = getConfiguration();
        const engineNames = {
            'baidu': '百度翻译',
            'youdao': '有道翻译',
            'tencent': '腾讯翻译'
        };
        const engineName = engineNames[config.translateEngine] || '百度翻译';
        
        try {
            const translator = getTranslateService();
            
            // 如果是自动检测，先检测语言
            if (from === 'auto') {
                const detected = this._detectLanguage(text);
                from = detected;
                to = detected === 'zh' ? 'en' : 'zh';
            }

            const translatedText = await translator.translate(text, from, to);
            
            this._view.webview.postMessage({
                type: 'translateResult',
                success: true,
                data: {
                    originalText: text,
                    translatedText: translatedText,
                    from: from,
                    to: to,
                    engine: engineName
                }
            });
        } catch (error) {
            this._view.webview.postMessage({
                type: 'translateResult',
                success: false,
                error: error.message
            });
        }
    }

    /**
     * 生成webview的HTML内容
     */
    _getHtmlForWebview(webview) {
        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
    <title>变量命名器</title>
    <style>
        * {
            box-sizing: border-box;
        }

        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            padding: 0;
            margin: 0;
        }

        /* 标签页导航 */
        .tabs {
            display: flex;
            border-bottom: 1px solid var(--vscode-panel-border);
            background-color: var(--vscode-editor-background);
            position: sticky;
            top: 0;
            z-index: 10;
        }

        .tab {
            flex: 1;
            padding: 12px 16px;
            text-align: center;
            cursor: pointer;
            background-color: var(--vscode-editor-background);
            border: none;
            color: var(--vscode-descriptionForeground);
            font-size: 13px;
            font-weight: 500;
            transition: all 0.2s;
            border-bottom: 2px solid transparent;
        }

        .tab:hover {
            background-color: var(--vscode-list-hoverBackground);
            color: var(--vscode-foreground);
        }

        .tab.active {
            color: var(--vscode-foreground);
            border-bottom-color: var(--vscode-focusBorder);
            background-color: var(--vscode-editor-background);
        }

        /* 标签页内容 */
        .tab-content {
            display: none;
            padding: 20px;
            animation: fadeIn 0.3s;
        }

        .tab-content.active {
            display: block;
        }
        
        /* 平滑滚动 */
        html {
            scroll-behavior: smooth;
        }

        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        /* 配置保存区域（顶部） */
        .save-config-section {
            background-color: var(--vscode-editor-background);
            border: 2px solid var(--vscode-focusBorder);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .save-config-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            padding-bottom: 15px;
            border-bottom: 2px solid var(--vscode-panel-border);
        }

        .save-config-header h2 {
            margin: 0;
            font-size: 18px;
            font-weight: bold;
            color: var(--vscode-foreground);
        }

        .unsaved-indicator {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 6px 12px;
            background-color: var(--vscode-inputValidation-warningBackground);
            border: 1px solid var(--vscode-inputValidation-warningBorder);
            border-radius: 4px;
            font-size: 12px;
            color: var(--vscode-inputValidation-warningForeground);
            animation: pulse 2s infinite;
        }

        .unsaved-dot {
            font-size: 16px;
            color: var(--vscode-inputValidation-warningBorder);
        }

        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.6; }
        }

        .engine-config {
            margin: 15px 0;
        }

        .config-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
        }

        @media (max-width: 600px) {
            .config-row {
                grid-template-columns: 1fr;
            }
        }

        .save-button-group {
            display: flex;
            gap: 10px;
            margin-top: 20px;
        }

        .save-button {
            flex: 1;
            padding: 10px 20px;
            font-size: 14px;
            font-weight: bold;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s;
        }

        .save-button:hover {
            background-color: var(--vscode-button-hoverBackground);
            transform: translateY(-1px);
        }

        .save-button:active {
            transform: translateY(0);
        }

        .config-section {
            margin-bottom: 25px;
            padding: 15px;
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            background-color: var(--vscode-editor-background);
        }

        .config-section h3 {
            margin-top: 0;
            margin-bottom: 15px;
            color: var(--vscode-foreground);
            font-size: 16px;
        }

        .form-group {
            margin-bottom: 15px;
        }

        label {
            display: block;
            margin-bottom: 5px;
            font-weight: bold;
            color: var(--vscode-foreground);
        }

        input, select {
            width: 100%;
            padding: 8px;
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            font-family: var(--vscode-font-family);
            box-sizing: border-box;
        }

        input:focus, select:focus {
            outline: none;
            border-color: var(--vscode-focusBorder);
        }

        button {
            padding: 8px 16px;
            border: 1px solid var(--vscode-button-border);
            border-radius: 3px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            cursor: pointer;
            font-family: var(--vscode-font-family);
            margin-right: 10px;
            margin-top: 10px;
        }

        button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }

        button.secondary {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }

        button.secondary:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }

        .test-section {
            border-top: 1px solid var(--vscode-panel-border);
            padding-top: 15px;
            margin-top: 15px;
        }

        .test-result {
            margin-top: 15px;
            padding: 15px;
            border-radius: 6px;
            border: 1px solid var(--vscode-panel-border);
        }

        .test-result.success {
            background-color: var(--vscode-editor-background);
            border-color: var(--vscode-testing-iconPassed);
        }

        .test-result.error {
            background-color: var(--vscode-errorBackground);
            color: var(--vscode-errorForeground);
            border-color: var(--vscode-testing-iconFailed);
        }

        .test-success {
            color: var(--vscode-foreground);
        }

        .main-result {
            margin-bottom: 15px;
        }

        .result-label {
            font-weight: bold;
            font-size: 14px;
            margin-bottom: 10px;
            color: var(--vscode-testing-iconPassed);
        }

        .result-text {
            margin: 8px 0;
            font-size: 13px;
        }

        .original {
            font-weight: bold;
            color: var(--vscode-foreground);
        }

        .translated {
            font-style: italic;
            color: var(--vscode-descriptionForeground);
        }

        .result-variable {
            margin-top: 12px;
            padding: 10px;
            background-color: var(--vscode-textCodeBlock-background);
            border-radius: 4px;
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .variable-label {
            font-weight: bold;
            color: var(--vscode-symbolIcon-variableForeground);
        }

        .variable-code {
            font-family: var(--vscode-editor-font-family);
            font-size: 14px;
            padding: 4px 8px;
            background-color: var(--vscode-input-background);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            flex: 1;
        }

        .copy-btn, .copy-btn-small {
            padding: 4px 8px;
            font-size: 12px;
            border: 1px solid var(--vscode-button-border);
            border-radius: 3px;
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
            cursor: pointer;
        }

        .copy-btn:hover, .copy-btn-small:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }

        .other-styles {
            margin-top: 10px;
            border-top: 1px solid var(--vscode-panel-border);
            padding-top: 10px;
        }

        .other-styles summary {
            cursor: pointer;
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-bottom: 8px;
        }

        .styles-list {
            margin-top: 8px;
        }

        .style-item {
            display: flex;
            align-items: center;
            gap: 10px;
            margin: 6px 0;
            padding: 6px;
            background-color: var(--vscode-list-hoverBackground);
            border-radius: 3px;
        }

        .style-name {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            min-width: 80px;
        }

        .style-code {
            font-family: var(--vscode-editor-font-family);
            font-size: 12px;
            padding: 2px 6px;
            background-color: var(--vscode-input-background);
            border-radius: 2px;
            flex: 1;
        }

        .loading {
            color: var(--vscode-progressBar-background);
        }

        .help-text {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-top: 5px;
        }

        .test-examples {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            margin-top: 5px;
        }

        .example-btn {
            padding: 4px 8px;
            font-size: 12px;
            border: 1px solid var(--vscode-button-border);
            border-radius: 3px;
            background-color: var(--vscode-list-hoverBackground);
            color: var(--vscode-foreground);
            cursor: pointer;
            margin: 0;
        }

        .example-btn:hover {
            background-color: var(--vscode-list-activeSelectionBackground);
        }

        /* 引擎选择标记 */
        .engine-badge {
            display: inline-block;
            padding: 2px 8px;
            background-color: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            border-radius: 10px;
            font-size: 11px;
            font-weight: bold;
            margin-left: 8px;
        }

        /* 翻译页面特殊样式 */
        textarea {
            width: 100%;
            min-height: 120px;
            padding: 10px;
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            font-family: var(--vscode-font-family);
            font-size: 14px;
            resize: vertical;
            line-height: 1.5;
        }

        textarea:focus {
            outline: none;
            border-color: var(--vscode-focusBorder);
        }

        textarea::placeholder {
            color: var(--vscode-input-placeholderForeground);
        }

        .button-group {
            display: flex;
            gap: 10px;
            margin-top: 10px;
        }

        .button-group button {
            flex: 1;
        }

        .result-section {
            margin-top: 20px;
            padding: 15px;
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            background-color: var(--vscode-editor-background);
            display: none;
        }

        .result-section.show {
            display: block;
        }

        .result-section.success {
            border-color: var(--vscode-testing-iconPassed);
        }

        .result-section.error {
            border-color: var(--vscode-testing-iconFailed);
            background-color: var(--vscode-inputValidation-errorBackground);
        }

        .result-header {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 12px;
            font-size: 14px;
            font-weight: bold;
        }

        .result-header.success {
            color: var(--vscode-testing-iconPassed);
        }

        .result-header.error {
            color: var(--vscode-testing-iconFailed);
        }

        .result-content {
            background-color: var(--vscode-textCodeBlock-background);
            padding: 12px;
            border-radius: 4px;
            margin-bottom: 12px;
            border-left: 3px solid var(--vscode-testing-iconPassed);
        }

        .result-value {
            font-size: 14px;
            color: var(--vscode-foreground);
            word-break: break-word;
        }

        .copy-button {
            padding: 6px 12px;
            font-size: 12px;
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
            border: none;
            border-radius: 3px;
            cursor: pointer;
            margin-top: 8px;
        }

        .copy-button:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }

        .language-info {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-top: 8px;
        }

        .language-badge {
            background-color: var(--vscode-badge-background);
            color: var(--vscode-badge-foreground);
            padding: 2px 8px;
            border-radius: 10px;
            font-size: 11px;
            font-weight: bold;
        }

        .spinner {
            display: inline-block;
            width: 20px;
            height: 20px;
            border: 3px solid var(--vscode-progressBar-background);
            border-top-color: transparent;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }

        @keyframes spin {
            to { transform: rotate(360deg); }
        }

        .example-chips {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-top: 5px;
        }

        .example-chip {
            padding: 4px 10px;
            font-size: 12px;
            border: 1px solid var(--vscode-button-border);
            border-radius: 12px;
            background-color: var(--vscode-list-hoverBackground);
            color: var(--vscode-foreground);
            cursor: pointer;
            transition: all 0.2s;
        }

        .example-chip:hover {
            background-color: var(--vscode-list-activeSelectionBackground);
            color: var(--vscode-list-activeSelectionForeground);
        }
    </style>
</head>
<body>
    <!-- 标签页导航 -->
    <div class="tabs">
        <button class="tab active" onclick="switchTab('config')">⚙️ 配置中心</button>
        <button class="tab" onclick="switchTab('translator')">🌐 智能翻译</button>
    </div>

    <!-- 配置中心标签页 -->
    <div id="config-tab" class="tab-content active">
        <!-- 配置保存区域（顶部） -->
        <div class="save-config-section">
            <div class="save-config-header">
                <h2>⚙️ 配置设置</h2>
                <div id="unsavedChanges" class="unsaved-indicator" style="display: none;">
                    <span class="unsaved-dot">●</span> 有未保存的更改
                </div>
            </div>
            
            <!-- 翻译引擎选择 -->
            <div class="form-group">
                <label for="translateEngine">翻译引擎:</label>
                <select id="translateEngine" onchange="markAsChanged(); updateEngineDisplay()">
                    <option value="baidu">百度翻译</option>
                    <option value="youdao">有道翻译</option>
                    <option value="tencent">腾讯翻译</option>
                </select>
            </div>

            <!-- 百度翻译配置 -->
            <div id="baidu-config" class="engine-config">
                <div class="config-row">
                    <div class="form-group">
                        <label for="baiduAppId">百度 APP ID:</label>
                        <input type="text" id="baiduAppId" placeholder="请输入百度翻译API的APP ID" oninput="markAsChanged()">
                    </div>
                    <div class="form-group">
                        <label for="baiduSecretKey">百度密钥:</label>
                        <input type="password" id="baiduSecretKey" placeholder="请输入百度翻译API的密钥" oninput="markAsChanged()">
                    </div>
                </div>
            </div>

            <!-- 有道翻译配置 -->
            <div id="youdao-config" class="engine-config">
                <div class="config-row">
                    <div class="form-group">
                        <label for="youdaoAppId">有道 APP ID:</label>
                        <input type="text" id="youdaoAppId" placeholder="请输入有道翻译API的APP ID" oninput="markAsChanged()">
                    </div>
                    <div class="form-group">
                        <label for="youdaoSecretKey">有道密钥:</label>
                        <input type="password" id="youdaoSecretKey" placeholder="请输入有道翻译API的密钥" oninput="markAsChanged()">
                    </div>
                </div>
            </div>

            <!-- 腾讯翻译配置 -->
            <div id="tencent-config" class="engine-config">
                <div class="config-row">
                    <div class="form-group">
                        <label for="tencentSecretId">腾讯 Secret ID:</label>
                        <input type="text" id="tencentSecretId" placeholder="请输入腾讯云翻译API的Secret ID" oninput="markAsChanged()">
                    </div>
                    <div class="form-group">
                        <label for="tencentSecretKey">腾讯密钥:</label>
                        <input type="password" id="tencentSecretKey" placeholder="请输入腾讯云翻译API的Secret Key" oninput="markAsChanged()">
                    </div>
                </div>
            </div>

            <!-- 命名风格 -->
            <div class="form-group">
                <label for="defaultStyle">默认命名风格:</label>
                <select id="defaultStyle" onchange="markAsChanged()">
                    <option value="camelCase">驼峰命名法 (camelCase)</option>
                    <option value="PascalCase">帕斯卡命名法 (PascalCase)</option>
                    <option value="snake_case">下划线命名法 (snake_case)</option>
                    <option value="kebab-case">短横线命名法 (kebab-case)</option>
                </select>
            </div>
            
            <div class="save-button-group">
                <button class="save-button" onclick="saveConfig()">💾 保存配置</button>
                <button class="secondary" onclick="resetConfig()">🔄 重置</button>
            </div>
            <div class="help-text" style="margin-top: 10px;">
                💡 提示：修改配置后请点击"保存配置"按钮使其生效
            </div>
        </div>

        <!-- 功能测试 -->
        <div class="config-section">
            <h3>🧪 功能测试<span id="test-engine-badge" class="engine-badge">百度翻译</span></h3>
            <div class="form-group">
                <label for="testText">测试文本:</label>
                <input type="text" id="testText" placeholder="输入中文描述" value="用户名">
            </div>
            <div class="form-group">
                <label>常用测试:</label>
                <div class="test-examples">
                    <button class="example-btn" onclick="setTestText('用户名')">用户名</button>
                    <button class="example-btn" onclick="setTestText('数据库连接')">数据库连接</button>
                    <button class="example-btn" onclick="setTestText('文件上传')">文件上传</button>
                    <button class="example-btn" onclick="setTestText('订单状态')">订单状态</button>
                </div>
            </div>
            <button class="secondary" onclick="testTranslation()">🔍 测试翻译</button>
            
            <div id="testResult" class="test-result" style="display: none;"></div>
        </div>
    </div>

    <!-- 智能翻译标签页 -->
    <div id="translator-tab" class="tab-content">
        <div class="translator-section">
            <h3>🌐 智能翻译<span id="trans-engine-badge" class="engine-badge">百度翻译</span></h3>
            <div class="help-text">
                输入中文自动翻译成英文，输入英文自动翻译成中文
            </div>
        </div>

        <div class="form-group">
            <label for="inputText">输入文本</label>
            <textarea 
                id="inputText" 
                placeholder="请输入要翻译的文本...&#10;&#10;示例：&#10;• 这是一个测试&#10;• This is a test"
            ></textarea>
            
            <div class="examples">
                <div class="example-chips">
                    <span class="example-chip" onclick="setInputText('你好，世界')">你好，世界</span>
                    <span class="example-chip" onclick="setInputText('Hello, World')">Hello, World</span>
                    <span class="example-chip" onclick="setInputText('人工智能')">人工智能</span>
                    <span class="example-chip" onclick="setInputText('Machine Learning')">Machine Learning</span>
                </div>
            </div>
        </div>

        <div class="button-group">
            <button id="translateBtn" onclick="translateText()">
                🔄 智能翻译
            </button>
            <button class="secondary" onclick="clearAll()">
                🗑️ 清空
            </button>
        </div>

        <div id="resultSection" class="result-section">
            <!-- 翻译结果将显示在这里 -->
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let isLoading = false;
        let isTranslating = false;
        let hasUnsavedChanges = false;
        let savedConfig = null;

        // 标签切换
        function switchTab(tabName) {
            // 更新标签按钮状态
            const tabs = document.querySelectorAll('.tab');
            tabs.forEach(tab => tab.classList.remove('active'));
            event.target.classList.add('active');

            // 更新标签页内容状态
            const tabContents = document.querySelectorAll('.tab-content');
            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(tabName + '-tab').classList.add('active');
        }

        // 标记配置已更改
        function markAsChanged() {
            hasUnsavedChanges = true;
            document.getElementById('unsavedChanges').style.display = 'flex';
        }

        // 清除更改标记
        function clearChangedMark() {
            hasUnsavedChanges = false;
            document.getElementById('unsavedChanges').style.display = 'none';
        }

        // 重置配置到上次保存的状态
        function resetConfig() {
            if (savedConfig) {
                loadConfigData(savedConfig);
                clearChangedMark();
                showResult('✅ 配置已重置到上次保存的状态', true);
            } else {
                vscode.postMessage({ type: 'loadConfig' });
            }
        }

        // 更新引擎显示
        function updateEngineDisplay() {
            const engine = document.getElementById('translateEngine').value;
            const engineNames = {
                'baidu': '百度翻译',
                'youdao': '有道翻译',
                'tencent': '腾讯翻译'
            };
            const engineName = engineNames[engine] || '百度翻译';
            
            // 更新所有引擎标记
            document.getElementById('test-engine-badge').textContent = engineName;
            document.getElementById('trans-engine-badge').textContent = engineName;
            
            // 显示/隐藏对应的配置区域
            document.getElementById('baidu-config').style.display = engine === 'baidu' ? 'block' : 'none';
            document.getElementById('youdao-config').style.display = engine === 'youdao' ? 'block' : 'none';
            document.getElementById('tencent-config').style.display = engine === 'tencent' ? 'block' : 'none';
        }

        // 设置测试文本
        function setTestText(text) {
            document.getElementById('testText').value = text;
        }

        // 设置输入文本
        function setInputText(text) {
            document.getElementById('inputText').value = text;
            document.getElementById('inputText').focus();
        }

        // 保存配置
        function saveConfig() {
            const config = {
                translateEngine: document.getElementById('translateEngine').value,
                baiduAppId: document.getElementById('baiduAppId').value.trim(),
                baiduSecretKey: document.getElementById('baiduSecretKey').value.trim(),
                youdaoAppId: document.getElementById('youdaoAppId').value.trim(),
                youdaoSecretKey: document.getElementById('youdaoSecretKey').value.trim(),
                tencentSecretId: document.getElementById('tencentSecretId').value.trim(),
                tencentSecretKey: document.getElementById('tencentSecretKey').value.trim(),
                defaultStyle: document.getElementById('defaultStyle').value
            };

            // 显示保存中状态
            const saveBtn = document.querySelector('.save-button');
            const originalText = saveBtn.textContent;
            saveBtn.disabled = true;
            saveBtn.textContent = '💾 保存中...';

            vscode.postMessage({
                type: 'saveConfig',
                config: config
            });
        }

        // 测试翻译
        function testTranslation() {
            const testText = document.getElementById('testText').value.trim();
            
            if (!testText) {
                showResult('请输入要测试的文本', false);
                return;
            }

            if (isLoading) return;

            isLoading = true;
            showResult('正在测试翻译...', true, true);

            vscode.postMessage({
                type: 'testTranslation',
                text: testText
            });
        }

        // 翻译文本（智能翻译标签页）
        function translateText() {
            const inputText = document.getElementById('inputText').value.trim();
            
            if (!inputText) {
                showTranslateError('请输入要翻译的文本');
                return;
            }

            if (isTranslating) return;

            isTranslating = true;
            document.getElementById('translateBtn').disabled = true;
            showTranslateLoading();

            vscode.postMessage({
                type: 'translate',
                text: inputText,
                from: 'auto',
                to: 'auto'
            });
        }

        // 清空翻译内容
        function clearAll() {
            document.getElementById('inputText').value = '';
            document.getElementById('resultSection').className = 'result-section';
            document.getElementById('resultSection').innerHTML = '';
            document.getElementById('inputText').focus();
        }

        // 显示结果
        function showResult(message, isSuccess, isLoading = false) {
            const resultDiv = document.getElementById('testResult');
            resultDiv.style.display = 'block';
            resultDiv.className = \`test-result \${isSuccess ? 'success' : 'error'} \${isLoading ? 'loading' : ''}\`;
            resultDiv.innerHTML = message;
        }

        // HTML转义
        function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        // 加载配置数据
        function loadConfigData(config) {
            document.getElementById('translateEngine').value = config.translateEngine || 'baidu';
            document.getElementById('baiduAppId').value = config.baiduAppId || '';
            document.getElementById('baiduSecretKey').value = config.baiduSecretKey || '';
            document.getElementById('youdaoAppId').value = config.youdaoAppId || '';
            document.getElementById('youdaoSecretKey').value = config.youdaoSecretKey || '';
            document.getElementById('tencentSecretId').value = config.tencentSecretId || '';
            document.getElementById('tencentSecretKey').value = config.tencentSecretKey || '';
            document.getElementById('defaultStyle').value = config.defaultStyle || 'camelCase';
            
            // 保存当前配置状态
            savedConfig = {
                translateEngine: config.translateEngine || 'baidu',
                baiduAppId: config.baiduAppId || '',
                baiduSecretKey: config.baiduSecretKey || '',
                youdaoAppId: config.youdaoAppId || '',
                youdaoSecretKey: config.youdaoSecretKey || '',
                tencentSecretId: config.tencentSecretId || '',
                tencentSecretKey: config.tencentSecretKey || '',
                defaultStyle: config.defaultStyle || 'camelCase'
            };
            
            // 更新引擎显示
            updateEngineDisplay();
            
            // 清除更改标记
            clearChangedMark();
        }

        // 显示翻译加载状态
        function showTranslateLoading() {
            const resultSection = document.getElementById('resultSection');
            resultSection.className = 'result-section show';
            resultSection.innerHTML = \`
                <div class="loading">
                    <div class="spinner"></div>
                    <div style="margin-top: 10px; text-align: center;">正在翻译...</div>
                </div>
            \`;
        }

        // 显示翻译错误
        function showTranslateError(message) {
            const resultSection = document.getElementById('resultSection');
            resultSection.className = 'result-section show error';
            resultSection.innerHTML = \`
                <div class="result-header error">
                    ❌ 翻译失败
                </div>
                <div style="color: var(--vscode-errorForeground);">
                    \${message}
                </div>
            \`;
        }

        // 显示翻译结果
        function showTranslateResult(data) {
            const resultSection = document.getElementById('resultSection');
            resultSection.className = 'result-section show success';
            resultSection.innerHTML = \`
                <div class="result-header success">
                    ✅ 翻译成功 <span class="engine-badge">\${data.engine || '百度翻译'}</span>
                </div>

                <div class="result-content">
                    <div class="result-text">
                        <div class="result-label">译文</div>
                        <div class="result-value">\${data.translatedText}</div>
                    </div>
                    <button class="copy-button" onclick="copyToClipboard('\${escapeHtml(data.translatedText)}')">
                        📋 复制译文
                    </button>
                </div>
            \`;
        }

        // 显示测试结果
        function showTestResult(data) {
            // 获取默认命名风格的结果作为主要显示
            const defaultStyle = document.getElementById('defaultStyle').value;
            const mainResult = data.variableNames[defaultStyle];
            const engineName = data.engine || '百度翻译';
            
            let html = \`
                <div class="test-success">
                    <div class="main-result">
                        <div class="result-label">✅ 翻译成功 <span class="engine-badge">\${engineName}</span></div>
                        <div class="result-text">原文: <span class="original">\${data.originalText}</span></div>
                        <div class="result-text">译文: <span class="translated">\${data.translatedText}</span></div>
                        <div class="result-variable">
                            <span class="variable-label">推荐变量名:</span>
                            <code class="variable-code">\${mainResult}</code>
                            <button onclick="copyToClipboard('\${mainResult}')" class="copy-btn">复制</button>
                        </div>
                    </div>
                    
                    <details class="other-styles">
                        <summary>查看其他命名风格</summary>
                        <div class="styles-list">
            \`;

            const styleNames = {
                'camelCase': '驼峰命名法',
                'PascalCase': '帕斯卡命名法', 
                'snake_case': '下划线命名法',
                'kebab-case': '短横线命名法'
            };

            Object.entries(data.variableNames).forEach(([style, name]) => {
                if (style !== defaultStyle) {
                    html += \`
                        <div class="style-item">
                            <span class="style-name">\${styleNames[style]}:</span>
                            <code class="style-code">\${name}</code>
                            <button onclick="copyToClipboard('\${name}')" class="copy-btn-small">复制</button>
                        </div>
                    \`;
                }
            });

            html += \`
                        </div>
                    </details>
                </div>
            \`;
            
            showResult(html, true);
        }
        
        // 复制到剪贴板功能
        function copyToClipboard(text) {
            vscode.postMessage({
                type: 'copyToClipboard',
                text: text
            });
        }

        // 监听来自扩展的消息
        window.addEventListener('message', event => {
            const message = event.data;
            
            switch (message.type) {
                case 'configLoaded':
                    loadConfigData(message.config);
                    break;
                    
                case 'configSaved':
                    isLoading = false;
                    const saveBtn = document.querySelector('.save-button');
                    saveBtn.disabled = false;
                    saveBtn.textContent = '💾 保存配置';
                    
                    if (message.success) {
                        // 更新保存的配置状态
                        savedConfig = {
                            translateEngine: document.getElementById('translateEngine').value,
                            baiduAppId: document.getElementById('baiduAppId').value,
                            baiduSecretKey: document.getElementById('baiduSecretKey').value,
                            youdaoAppId: document.getElementById('youdaoAppId').value,
                            youdaoSecretKey: document.getElementById('youdaoSecretKey').value,
                            tencentSecretId: document.getElementById('tencentSecretId').value,
                            tencentSecretKey: document.getElementById('tencentSecretKey').value,
                            defaultStyle: document.getElementById('defaultStyle').value
                        };
                        clearChangedMark();
                        showResult('✅ 配置保存成功！配置已生效。', true);
                        
                        // 3秒后自动隐藏提示
                        setTimeout(() => {
                            const testResult = document.getElementById('testResult');
                            if (testResult) {
                                testResult.style.display = 'none';
                            }
                        }, 3000);
                    } else {
                        showResult(\`❌ 保存失败: \${message.error}\`, false);
                    }
                    break;
                    
                case 'testResult':
                    isLoading = false;
                    if (message.success) {
                        showTestResult(message.data);
                    } else {
                        showResult(\`❌ 测试失败: \${message.error}\`, false);
                    }
                    break;
                    
                case 'translateResult':
                    isTranslating = false;
                    document.getElementById('translateBtn').disabled = false;
                    
                    if (message.success) {
                        showTranslateResult(message.data);
                    } else {
                        showTranslateError(message.error);
                    }
                    break;
            }
        });

        // 页面加载完成后的初始化
        window.addEventListener('DOMContentLoaded', function() {
            // 支持Enter键提交（Ctrl+Enter）
            const inputTextElement = document.getElementById('inputText');
            if (inputTextElement) {
                inputTextElement.addEventListener('keydown', function(e) {
                    if (e.key === 'Enter' && e.ctrlKey) {
                        translateText();
                    }
                });
            }

            // 请求配置数据
            vscode.postMessage({ type: 'loadConfig' });
        });
    </script>
</body>
</html>`;
    }
}

/**
 * 插件停用函数
 */
function deactivate() {}

module.exports = {
    activate,
    deactivate
};
