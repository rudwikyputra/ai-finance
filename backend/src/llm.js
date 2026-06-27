import OpenAI from 'openai';

/**
 * LLM Provider Layer — abstraction for multiple AI providers.
 * DeepSeek, OpenAI, and Gemini all support OpenAI-compatible API format.
 */
class LLMProvider {
  constructor(config = {}) {
    this.provider = config.provider || process.env.LLM_PROVIDER || 'deepseek';
    this.apiKey = config.apiKey || this._getApiKey();
    this.model = config.model || this._getDefaultModel();
    this.baseURL = config.baseURL || this._getBaseUrl();
    this.maxTokens = config.maxTokens || 4096;
    this.temperature = config.temperature ?? 0.7;

    this.client = new OpenAI({
      apiKey: this.apiKey,
      baseURL: this.baseURL,
    });
  }

  _getApiKey() {
    const keyMap = {
      deepseek: process.env.DEEPSEEK_API_KEY,
      openai: process.env.OPENAI_API_KEY,
      gemini: process.env.GEMINI_API_KEY,
    };
    return keyMap[this.provider] || process.env.DEEPSEEK_API_KEY;
  }

  _getDefaultModel() {
    const modelMap = {
      deepseek: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      openai: process.env.OPENAI_MODEL || 'gpt-4o',
      gemini: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    };
    return modelMap[this.provider];
  }

  _getBaseUrl() {
    const urlMap = {
      deepseek: 'https://api.deepseek.com',
      openai: 'https://api.openai.com/v1',
      gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    };
    return urlMap[this.provider];
  }

  /**
   * Send a chat completion request
   * @param {Array} messages - Array of {role, content} messages
   * @param {Object} opts - Optional overrides
   * @returns {Promise<string>} Response text
   */
  async chat(messages, opts = {}) {
    const resp = await this.client.chat.completions.create({
      model: opts.model || this.model,
      messages,
      max_tokens: opts.maxTokens || this.maxTokens,
      temperature: opts.temperature ?? this.temperature,
      stream: false,
    });

    return resp.choices[0]?.message?.content || '';
  }

  /**
   * Streaming chat completion — returns async iterable
   */
  async *chatStream(messages, opts = {}) {
    const stream = await this.client.chat.completions.create({
      model: opts.model || this.model,
      messages,
      max_tokens: opts.maxTokens || this.maxTokens,
      temperature: opts.temperature ?? this.temperature,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) yield content;
    }
  }

  /**
   * Helper: get provider info for frontend
   */
  getInfo() {
    return {
      provider: this.provider,
      model: this.model,
    };
  }
}

export default LLMProvider;
