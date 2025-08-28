import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 专门处理追问的端点
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { originalSpeech, question } = req.body;

    if (!originalSpeech || !question) {
      return res.status(400).json({ error: '原始演讲稿和问题都不能为空' });
    }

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

    const answer = completion.choices[0]?.message?.content;

    res.status(200).json({
      success: true,
      answer: answer,
      question: question
    });

  } catch (error) {
    console.error('处理追问出错:', error);
    res.status(500).json({ 
      success: false,
      error: '处理追问时出错'
    });
  }
}