// 导入OpenAI库
import OpenAI from 'openai';

// 创建OpenAI客户端实例，从环境变量读取API密钥
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 处理演讲稿批改请求
export default async function handler(req, res) {
  
  // 设置CORS头部，允许前端访问（重要！）
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // 处理OPTIONS请求（预检请求）
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // 只允许POST请求
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed', 
      message: '只支持POST请求' 
    });
  }

  try {
    const { message, questionType, followUpQuestion } = req.body;

    // 验证消息是否存在
    if (!message && !followUpQuestion) {
      return res.status(400).json({ 
        error: 'Bad request', 
        message: '请求内容不能为空' 
      });
    }

    console.log('收到请求:', { 
      hasMessage: !!message, 
      questionType, 
      hasFollowUp: !!followUpQuestion 
    });

    let aiResponse;
    
    if (followUpQuestion) {
      // 处理追问请求
      aiResponse = await handleFollowUpQuestion(message, followUpQuestion);
    } else {
      // 处理演讲稿批改请求
      aiResponse = await handleSpeechEvaluation(message, questionType);
    }

    // 解析AI的回复为结构化数据
    const structuredResponse = parseAIResponse(aiResponse);

    // 返回成功响应
    res.status(200).json({ 
      success: true,
      ...structuredResponse
    });

  } catch (error) {
    // 错误处理
    console.error('调用OpenAI出错:', error);

    let errorMessage = '服务器内部错误';
    let statusCode = 500;

    if (error.response) {
      statusCode = error.response.status;
      errorMessage = error.response.data.error?.message || 'OpenAI API错误';
    } else if (error.message.includes('API key')) {
      errorMessage = 'API密钥配置错误，请检查环境变量';
    } else if (error.message.includes('network')) {
      errorMessage = '网络连接失败，请检查网络设置';
    }

    res.status(statusCode).json({ 
      success: false,
      error: errorMessage,
      message: error.message 
    });
  }
}

// 处理演讲稿批改
async function handleSpeechEvaluation(speechText, questionType = 'comprehensive') {
  const prompt = `你是一个专业的英语演讲教练。请对以下英语演讲稿进行详细批改：

演讲稿内容：
"""
${speechText}
"""

请按照以下格式提供结构化反馈：

1. 综合评分：给出一个0-30分的分数
2. 评价：用一句话总结整体表现
3. 语言修改建议：列出3-5个具体的语言问题，每个问题包含：
   - 位置描述
   - 具体问题
   - 修改建议
   - 修改原因
4. 框架逻辑建议：提供2-3个关于演讲结构和逻辑的建议

请用中文回复，确保反馈专业、建设性且易于理解。`;

  const completion = await openai.chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 2000,
    temperature: 0.7,
  });

  return completion.choices[0]?.message?.content;
}

// 处理追问问题
async function handleFollowUpQuestion(originalSpeech, question) {
  const prompt = `基于以下英语演讲稿：
"""
${originalSpeech}
"""

用户提出了一个追问："${question}"

请用中文提供专业、详细的回答，回答应该：
1. 直接针对用户的问题
2. 结合演讲稿的具体内容进行分析
3. 提供实用的建议和示例
4. 结构清晰，易于理解

请用友好的语气回答，并确保回答内容对提高演讲技能有实际帮助。`;

  const completion = await openai.chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 1000,
    temperature: 0.7,
  });

  return completion.choices[0]?.message?.content;
}

// 解析AI的回复为结构化数据
function parseAIResponse(responseText) {
  // 这里实现解析逻辑，将AI的文本回复转换为结构化数据
  // 由于AI回复格式可能变化，这里提供基本的结构化处理
  
  try {
    // 提取评分
    const scoreMatch = responseText.match(/综合评分[：:]\s*(\d+)\s*\/\s*30/);
    const score = scoreMatch ? parseInt(scoreMatch[1]) : null;

    // 提取评价
    const evaluationMatch = responseText.match(/评价[：:]\s*(.+?)(?=\n|$)/);
    const evaluation = evaluationMatch ? evaluationMatch[1].trim() : '';

    // 这里可以添加更复杂的解析逻辑来提取语言问题和框架建议
    // 由于解析复杂性，建议在前端也保留原始文本显示

    return {
      rawResponse: responseText,
      score: score,
      evaluation: evaluation,
      // 其他结构化字段可以根据需要添加
      needsManualParse: true // 标识需要前端辅助解析
    };

  } catch (parseError) {
    console.error('解析AI回复出错:', parseError);
    // 如果解析失败，返回原始文本
    return {
      rawResponse: responseText,
      needsManualParse: true
    };
  }
}