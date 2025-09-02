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
        appId: config.get('baiduAppId', ''),
        secretKey: config.get('baiduSecretKey', ''),
        defaultStyle: config.get('defaultNamingStyle', 'camelCase')
    };
}

/**
 * 检查API配置是否完整
 */
function checkApiConfiguration() {
    const config = getConfiguration();
    if (!config.appId || !config.secretKey) {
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
    return true;
}

/**
 * 翻译并生成变量名
 * @param {string} text 要翻译的文本
 */
async function translateAndGenerateVariableName(text) {
    if (!checkApiConfiguration()) return;

    const config = getConfiguration();
    const translator = new BaiduTranslateService(config.appId, config.secretKey);

    try {
        // 显示进度
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "正在生成变量名...",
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

    context.subscriptions.push(translateCommand, settingsCommand);

    // 显示欢迎消息
    vscode.window.showInformationMessage(
        '变量命名器插件已激活！请在设置中配置您的百度翻译API凭据。',
        '打开设置'
    ).then(selection => {
        if (selection === '打开设置') {
            vscode.commands.executeCommand('workbench.action.openSettings', 'variableNamer');
        }
    });
}

/**
 * 插件停用函数
 */
function deactivate() {}

module.exports = {
    activate,
    deactivate
};