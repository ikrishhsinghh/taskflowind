const ALLOWED_EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
const ALLOWED_DIFFICULTIES = ["Easy", "Medium", "Hard"];
const ALLOWED_EFFORTS = ["Low", "Moderate", "High"];
const ALLOWED_COMPLEXITIES = ["Simple", "Intermediate", "Complex"];

const DEFAULT_TIMEOUT_MS = Number(process.env.AI_REQUEST_TIMEOUT_MS) || 25000;

/**
 * Build the exact common prompt template sent identically to both Gemini and Groq.
 */
function buildTaskSensePrompt({ taskDescription, experienceLevel, additionalRequirements }) {
    const additionalText =
        additionalRequirements && additionalRequirements.trim()
            ? additionalRequirements.trim()
            : "None provided.";

    return `You are TASKSENSE AI, an intelligent task analysis assistant integrated into TASKFLOW.

Analyse the following task and estimate the time, difficulty and effort required to complete it.

TASK DESCRIPTION:
${taskDescription.trim()}

USER EXPERIENCE LEVEL:
${experienceLevel}

ADDITIONAL REQUIREMENTS:
${additionalText}

Provide the following:

1. Estimated completion time with minimum and maximum hours.
2. Difficulty level: Easy, Medium or Hard.
3. Effort level: Low, Moderate or High.
4. Complexity level: Simple, Intermediate or Complex.
5. Required skills and knowledge.
6. Required tools, software and resources.
7. Three practical recommendations.
8. Explanation of your estimation.
9. Assumptions used while estimating.

Consider the user's experience level, project scope and available information.

Do not provide unrealistic estimates.

If important information is missing, clearly state your assumptions.

Return valid JSON only.`;
}

const JSON_SCHEMA_INSTRUCTION = `Return ONLY a valid JSON object matching this exact structure and keys:
{
  "estimated_hours": {
    "minimum": number,
    "maximum": number
  },
  "difficulty": "Easy" | "Medium" | "Hard",
  "effort": "Low" | "Moderate" | "High",
  "complexity": "Simple" | "Intermediate" | "Complex",
  "required_skills": string[],
  "required_resources": string[],
  "recommendations": [string, string, string],
  "explanation": string,
  "assumptions": string[]
}`;

/**
 * Safely extract and parse JSON from an AI model text response.
 */
function parseJsonFromResponse(rawText) {
    if (typeof rawText !== "string" || !rawText.trim()) {
        throw new Error("AI provider returned an empty response.");
    }

    let cleaned = rawText.trim();

    // Strip markdown code fences if present
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch && fenceMatch[1]) {
        cleaned = fenceMatch[1].trim();
    }

    // Attempt direct parse first
    try {
        return JSON.parse(cleaned);
    } catch {
        // Fallback: extract first {...} block
        const firstBrace = cleaned.indexOf("{");
        const lastBrace = cleaned.lastIndexOf("}");
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            const slice = cleaned.slice(firstBrace, lastBrace + 1);
            return JSON.parse(slice);
        }
        throw new Error("AI provider returned invalid JSON.");
    }
}

function normalizeEnum(value, allowed, fallback) {
    if (typeof value !== "string") return fallback;
    const match = allowed.find((item) => item.toLowerCase() === value.trim().toLowerCase());
    return match || fallback;
}

function normalizeStringArray(value, fallback = []) {
    if (!Array.isArray(value)) return fallback;
    return value
        .map((item) => (typeof item === "string" ? item.trim() : String(item || "").trim()))
        .filter(Boolean);
}

/**
 * Validate and normalize an AI provider's parsed JSON into the canonical TaskSense schema.
 */
function normalizeTaskSenseResponse(parsed) {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("AI response JSON must be an object.");
    }

    const rawHours = parsed.estimated_hours || {};
    let minHours = Number(rawHours.minimum);
    let maxHours = Number(rawHours.maximum);

    if (!Number.isFinite(minHours) || minHours < 0) {
        minHours = 1;
    }
    if (!Number.isFinite(maxHours) || maxHours < minHours) {
        maxHours = Math.max(minHours, 2);
    }

    minHours = Math.round(minHours * 10) / 10;
    maxHours = Math.round(maxHours * 10) / 10;

    const difficulty = normalizeEnum(parsed.difficulty, ALLOWED_DIFFICULTIES, "Medium");
    const effort = normalizeEnum(parsed.effort, ALLOWED_EFFORTS, "Moderate");
    const complexity = normalizeEnum(parsed.complexity, ALLOWED_COMPLEXITIES, "Intermediate");

    const required_skills = normalizeStringArray(parsed.required_skills);
    const required_resources = normalizeStringArray(parsed.required_resources);
    const recommendations = normalizeStringArray(parsed.recommendations).slice(0, 3);
    const assumptions = normalizeStringArray(parsed.assumptions);

    const explanation =
        typeof parsed.explanation === "string" && parsed.explanation.trim()
            ? parsed.explanation.trim()
            : "Estimation generated based on the provided task scope and experience level.";

    return {
        estimated_hours: {
            minimum: minHours,
            maximum: maxHours
        },
        difficulty,
        effort,
        complexity,
        required_skills,
        required_resources,
        recommendations,
        explanation,
        assumptions
    };
}

/**
 * Measure elapsed milliseconds using high-resolution Node timer.
 */
function measureElapsedMs(startHrTime) {
    const diffNs = process.hrtime.bigint() - startHrTime;
    return Math.max(1, Math.round(Number(diffNs) / 1_000_000));
}

module.exports = {
    ALLOWED_EXPERIENCE_LEVELS,
    DEFAULT_TIMEOUT_MS,
    JSON_SCHEMA_INSTRUCTION,
    buildTaskSensePrompt,
    parseJsonFromResponse,
    normalizeTaskSenseResponse,
    measureElapsedMs
};
