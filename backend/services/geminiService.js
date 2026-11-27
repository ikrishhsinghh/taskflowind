const {
    DEFAULT_TIMEOUT_MS,
    JSON_SCHEMA_INSTRUCTION,
    parseJsonFromResponse,
    normalizeTaskSenseResponse,
    measureElapsedMs
} = require("./taskSenseUtils");

const DEFAULT_GEMINI_MODEL = "gemini-3-flash-preview";

/**
 * Analyse a task prompt using the official Google Gemini generateContent API.
 * Never logs or returns API keys.
 */
async function analyzeTask(prompt) {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();

    if (!apiKey) {
        return {
            provider: "gemini",
            model,
            success: false,
            responseTimeMs: 0,
            data: null,
            error: "Google Gemini API key is not configured on the server."
        };
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
    )}:generateContent`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    const startTime = process.hrtime.bigint();

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey
            },
            body: JSON.stringify({
                systemInstruction: {
                    parts: [{ text: JSON_SCHEMA_INSTRUCTION }]
                },
                contents: [
                    {
                        parts: [{ text: prompt }]
                    }
                ],
                generationConfig: {
                    temperature: 0.2,
                    responseMimeType: "application/json"
                }
            }),
            signal: controller.signal
        });

        const responseTimeMs = measureElapsedMs(startTime);
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            const apiMsg = payload?.error?.message || "";
            if (response.status === 404) {
                throw new Error(
                    `Configured Gemini model "${model}" is unavailable. Please verify GEMINI_MODEL.`
                );
            }
            if (response.status === 429) {
                throw new Error("Google Gemini rate limit exceeded. Please try again shortly.");
            }
            if (response.status === 401 || response.status === 403) {
                throw new Error("Google Gemini authentication failed. Check server API credentials.");
            }
            throw new Error(apiMsg || `Google Gemini request failed with status ${response.status}.`);
        }

        const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = parseJsonFromResponse(rawText);
        const normalized = normalizeTaskSenseResponse(parsed);

        return {
            provider: "gemini",
            model,
            success: true,
            responseTimeMs,
            data: normalized,
            error: null
        };
    } catch (err) {
        const responseTimeMs = measureElapsedMs(startTime);
        const errorMessage =
            err.name === "AbortError"
                ? `Google Gemini request timed out after ${Math.round(DEFAULT_TIMEOUT_MS / 1000)}s.`
                : err.message || "Google Gemini analysis failed.";

        return {
            provider: "gemini",
            model,
            success: false,
            responseTimeMs,
            data: null,
            error: errorMessage
        };
    } finally {
        clearTimeout(timeoutId);
    }
}

module.exports = {
    analyzeTask
};
