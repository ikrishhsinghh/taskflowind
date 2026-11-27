const geminiService = require("../services/geminiService");
const groqService = require("../services/groqService");
const {
    ALLOWED_EXPERIENCE_LEVELS,
    buildTaskSensePrompt
} = require("../services/taskSenseUtils");

const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_ADDITIONAL_LENGTH = 2000;

/**
 * POST /api/ai/tasksense/compare
 * Runs Google Gemini and Groq concurrently with the exact same prompt and returns both results + timings.
 */
const compareTaskEstimates = async (req, res, next) => {
    try {
        const { taskDescription, experienceLevel, additionalRequirements } = req.body || {};

        if (typeof taskDescription !== "string" || !taskDescription.trim()) {
            return res.status(400).json({
                success: false,
                message: "Task description is required."
            });
        }

        if (taskDescription.trim().length > MAX_DESCRIPTION_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Task description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`
            });
        }

        if (
            typeof experienceLevel !== "string" ||
            !ALLOWED_EXPERIENCE_LEVELS.includes(experienceLevel)
        ) {
            return res.status(400).json({
                success: false,
                message: "Experience level must be Beginner, Intermediate, or Advanced."
            });
        }

        if (additionalRequirements !== undefined && additionalRequirements !== null) {
            if (typeof additionalRequirements !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Additional requirements must be a string."
                });
            }
            if (additionalRequirements.length > MAX_ADDITIONAL_LENGTH) {
                return res.status(400).json({
                    success: false,
                    message: `Additional requirements cannot exceed ${MAX_ADDITIONAL_LENGTH} characters.`
                });
            }
        }

        const prompt = buildTaskSensePrompt({
            taskDescription,
            experienceLevel,
            additionalRequirements: additionalRequirements || ""
        });

        const [geminiSettled, groqSettled] = await Promise.allSettled([
            geminiService.analyzeTask(prompt),
            groqService.analyzeTask(prompt)
        ]);

        const geminiResult =
            geminiSettled.status === "fulfilled"
                ? geminiSettled.value
                : {
                      provider: "gemini",
                      model: process.env.GEMINI_MODEL || "gemini-3-flash-preview",
                      success: false,
                      responseTimeMs: 0,
                      data: null,
                      error: geminiSettled.reason?.message || "Google Gemini analysis failed."
                  };

        const groqResult =
            groqSettled.status === "fulfilled"
                ? groqSettled.value
                : {
                      provider: "groq",
                      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
                      success: false,
                      responseTimeMs: 0,
                      data: null,
                      error: groqSettled.reason?.message || "Groq analysis failed."
                  };

        return res.status(200).json({
            success: true,
            data: {
                gemini: geminiResult,
                groq: groqResult
            }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    compareTaskEstimates
};
