const Message = require('../models/Message');

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';

const callClaude = async (systemPrompt, userContent, maxTokens = 500) => {
  const response = await fetch(ANTHROPIC_API, {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }],
    }),
  });

  if (!response.ok) throw new Error(`Claude API error: ${response.status}`);
  const data = await response.json();
  return data.content[0].text;
};

// ─── Auto-reply suggestions ───────────────────────────────────────────────────
exports.suggestReplies = async (req, res) => {
  const { messages } = req.body; // last 5 messages [{sender, content}]

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.json({
      success: true,
      suggestions: ['👍 Got it!', 'Thanks for letting me know', 'Sounds good!'],
    });
  }

  const context = messages.map((m) => `${m.senderName}: ${m.content}`).join('\n');

  const text = await callClaude(
    'You are a smart reply assistant. Given a chat conversation, suggest exactly 3 short, natural reply options for the last message. Return ONLY a JSON array of 3 strings. Each reply must be under 12 words. Be conversational, not robotic.',
    `Chat history:\n${context}\n\nGenerate 3 smart reply options as JSON array.`,
    150
  );

  let suggestions;
  try {
    const cleaned = text.replace(/```json|```/g, '').trim();
    suggestions = JSON.parse(cleaned);
  } catch {
    suggestions = ['👍 Got it!', 'Sounds good!', 'Thanks!'];
  }

  res.json({ success: true, suggestions });
};

// ─── Summarize conversation ───────────────────────────────────────────────────
exports.summarize = async (req, res) => {
  const { conversationId } = req.params;
  const { limit = 50 } = req.query;

  const messages = await Message.find({
    conversationId,
    isDeleted: false,
    type: 'text',
  })
    .populate('sender', 'username')
    .sort({ createdAt: -1 })
    .limit(Number(limit));

  if (messages.length === 0) {
    return res.json({ success: true, summary: 'No messages to summarize.' });
  }

  const context = messages
    .reverse()
    .map((m) => `${m.sender.username}: ${m.content}`)
    .join('\n');

  const summary = await callClaude(
    'You are a conversation summarizer. Given a chat history, provide a concise bullet-point TL;DR of key topics, decisions, and action items. Be brief and clear.',
    context,
    400
  );

  res.json({ success: true, summary });
};

// ─── Translate message ────────────────────────────────────────────────────────
exports.translate = async (req, res) => {
  const { text, targetLanguage = 'English' } = req.body;

  const translated = await callClaude(
    `You are a translator. Translate the given text to ${targetLanguage}. Return ONLY the translated text, nothing else.`,
    text,
    300
  );

  res.json({ success: true, translated, targetLanguage });
};

// ─── Toxic message detection ──────────────────────────────────────────────────
exports.detectToxic = async (req, res) => {
  const { content } = req.body;

  // Try Perspective API first
  if (process.env.PERSPECTIVE_API_KEY) {
    try {
      const resp = await fetch(
        `https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze?key=${process.env.PERSPECTIVE_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            comment: { text: content },
            languages: ['en'],
            requestedAttributes: { TOXICITY: {}, SEVERE_TOXICITY: {}, INSULT: {} },
          }),
        }
      );
      const data = await resp.json();
      const score = data.attributeScores?.TOXICITY?.summaryScore?.value || 0;
      return res.json({ success: true, isToxic: score > 0.7, score });
    } catch {}
  }

  // Fallback to Claude
  const result = await callClaude(
    'Analyze if the given message is toxic, hateful, or harmful. Return ONLY a JSON object: {"isToxic": boolean, "score": 0.0-1.0, "reason": "brief reason or null"}',
    content,
    100
  );

  try {
    const parsed = JSON.parse(result.replace(/```json|```/g, '').trim());
    res.json({ success: true, ...parsed });
  } catch {
    res.json({ success: true, isToxic: false, score: 0 });
  }
};

// ─── Code review / explain ────────────────────────────────────────────────────
exports.reviewCode = async (req, res) => {
  const { code, action = 'explain' } = req.body;

  const prompts = {
    explain: 'Explain what this code does in simple terms. Be concise.',
    review: 'Review this code for bugs, issues, and improvements. Be specific.',
    improve: 'Improve this code. Return the improved version with a brief explanation.',
  };

  const result = await callClaude(
    prompts[action] || prompts.explain,
    code,
    600
  );

  res.json({ success: true, result });
};
