'use strict';
const GeminiReview = (() => {
  async function review(paper, token) {
    const response = await fetch('https://alzheimer-research-api.liesharn.workers.dev/review', {
      method: 'POST',
      headers: {'Content-Type':'application/json', Authorization:'Bearer '+token},
      body: JSON.stringify({pmid: String(paper.id)}),
      signal: AbortSignal.timeout(90000)
    });
    const result = await response.json();
    if (!response.ok) {
      const error = new Error(result.error || '研究服務 HTTP '+response.status);
      error.status = response.status;
      throw error;
    }
    if (!['done','insufficient'].includes(result.status) || typeof result.category !== 'string') {
      throw Error('研究服務回傳格式錯誤');
    }
    return result;
  }
  return {review};
})();