const axios = require('axios');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

const aiHttp = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: env.aiServiceTimeoutMs,
  proxy: false,
  headers: { 'Content-Type': 'application/json' },
});

async function callAiService(endpoint, payload) {
  try {
    const response = await aiHttp.post(endpoint, payload);
    return response.data;
  } catch (err) {
    const status = err.response?.status || 503;
    throw new AppError(
      status >= 500 ? 503 : status,
      'AI_SERVICE_UNAVAILABLE',
      { upstreamError: err.response?.data || err.message },
      'AI decision service is currently unavailable',
      'AI சேவை தற்போது கிடைக்கவில்லை'
    );
  }
}

module.exports = { callAiService };
