const {
    DEFAULT_TIMEOUT_MS,
    JSON_SCHEMA_INSTRUCTION,
    parseJsonFromResponse,
    normalizeTaskSenseResponse,
    measureElapsedMs
} = require("./taskSenseUtils");

const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";

/**
 * Analyse a task prompt using the official Groq Chat Completions API.
 * Never logs or returns API keys.
 */
async function analyzeTask(prompt) {
    const apiKey = (process.env.GROQ_API_KEY || "").trim();
    const model = (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();

    if (!apiKey) {
        return {
            provider: "groq",
            model,
            success: false,
            responseTimeMs: 0,
            data: null,
            error: "Groq API key is not configured on the server."
        };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    const startTime = process.hrtime.bigint();

    try {
        const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model,
                messages: [
                    {
                        role: "system",
                        content: JSON_SCHEMA_INSTRUCTION
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.2,
                response_format: { type: "json_object" }
            }),
            signal: controller.signal
        });

        const responseTimeMs = measureElapsedMs(startTime);
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            const apiMsg = payload?.error?.message || "";
            if (response.status === 404 || apiMsg.toLowerCase().includes("model_not_found")) {
                throw new Error(
                    `Configured Groq model "${model}" is unavailable. Please verify GROQ_MODEL.`
                );
            }
            if (response.status === 429) {
                throw new Error("Groq API rate limit exceeded. Please try again shortly.");
            }
            if (response.status === 401 || response.status === 403) {
                throw new Error("Groq authentication failed. Check server API credentials.");
            }
            throw new Error(apiMsg || `Groq request failed with status ${response.status}.`);
        }

        const rawText = payload?.choices?.[0]?.message?.content;
        const parsed = parseJsonFromResponse(rawText);
        const normalized = normalizeTaskSenseResponse(parsed);

        return {
            provider: "groq",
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
                ? `Groq request timed out after ${Math.round(DEFAULT_TIMEOUT_MS / 1000)}s.`
                : err.message || "Groq analysis failed.";

        return {
            provider: "groq",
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
