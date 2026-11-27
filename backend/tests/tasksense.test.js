jest.mock("firebase-admin/app", () => ({
    initializeApp: jest.fn(),
    cert: jest.fn((sa) => sa),
    getApps: jest.fn(() => [1])
}));

const mockTimestamp = {
    now: jest.fn(() => ({ _seconds: 0, _nanoseconds: 0 })),
    fromDate: jest.fn((d) => ({ _seconds: Math.floor(d.getTime() / 1000), _nanoseconds: 0 }))
};

const mockDocRef = {
    get: jest.fn(),
    set: jest.fn(() => Promise.resolve()),
    update: jest.fn(() => Promise.resolve()),
    delete: jest.fn(() => Promise.resolve())
};

const mockCollection = {
    add: jest.fn(async (data) => ({ id: "task-with-hours", ...data })),
    doc: jest.fn(() => mockDocRef),
    where: jest.fn(() => mockCollection),
    orderBy: jest.fn(() => mockCollection),
    get: jest.fn()
};

jest.mock("firebase-admin/firestore", () => ({
    getFirestore: jest.fn(() => ({
        collection: jest.fn(() => mockCollection)
    })),
    Timestamp: mockTimestamp
}));

jest.mock("firebase-admin/auth", () => ({
    getAuth: jest.fn(() => ({
        verifyIdToken: jest.fn((token) => {
            if (token === "valid-token") {
                return Promise.resolve({
                    uid: "test-uid-123",
                    email: "test@example.com",
                    email_verified: true
                });
            }
            return Promise.reject(new Error("Invalid token"));
        })
    }))
}));

const express = require("express");
const request = require("supertest");
const aiRoutes = require("../routes/aiRoutes");
const taskRoutes = require("../routes/taskRoutes");
const errorHandler = require("../middlewares/errorHandler");
const geminiService = require("../services/geminiService");
const groqService = require("../services/groqService");
const {
    buildTaskSensePrompt,
    parseJsonFromResponse,
    normalizeTaskSenseResponse
} = require("../services/taskSenseUtils");

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use("/api/ai", aiRoutes);
app.use("/api/tasks", taskRoutes);
app.use(errorHandler);

const validAuth = { Authorization: "Bearer valid-token" };

describe("TaskSense AI Utils", () => {
    test("buildTaskSensePrompt injects task, experience level, and additional info", () => {
        const prompt = buildTaskSensePrompt({
            taskDescription: "Build auth API",
            experienceLevel: "Intermediate",
            additionalRequirements: "Use Express 5"
        });
        expect(prompt).toContain("Build auth API");
        expect(prompt).toContain("Intermediate");
        expect(prompt).toContain("Use Express 5");
        expect(prompt).toContain("Return valid JSON only.");
    });

    test("parseJsonFromResponse handles markdown fences and normalizeTaskSenseResponse clamps fields", () => {
        const raw = "```json\n{\"estimated_hours\":{\"minimum\":5,\"maximum\":3},\"difficulty\":\"hard\",\"effort\":\"HIGH\",\"complexity\":\"complex\",\"required_skills\":[\"Node.js\"],\"required_resources\":[\"VS Code\"],\"recommendations\":[\"R1\",\"R2\",\"R3\",\"R4\"],\"explanation\":\"Solid plan\",\"assumptions\":[\"A1\"]}\n```";
        const parsed = parseJsonFromResponse(raw);
        const normalized = normalizeTaskSenseResponse(parsed);
        expect(normalized.estimated_hours).toEqual({ minimum: 5, maximum: 5 });
        expect(normalized.difficulty).toBe("Hard");
        expect(normalized.effort).toBe("High");
        expect(normalized.complexity).toBe("Complex");
        expect(normalized.recommendations).toHaveLength(3);
    });
});

describe("POST /api/ai/tasksense/compare", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("rejects unauthenticated requests with 401", async () => {
        const res = await request(app)
            .post("/api/ai/tasksense/compare")
            .send({ taskDescription: "Test", experienceLevel: "Beginner" });
        expect(res.statusCode).toBe(401);
    });

    test("validates missing taskDescription and invalid experienceLevel", async () => {
        const res1 = await request(app)
            .post("/api/ai/tasksense/compare")
            .set(validAuth)
            .send({ taskDescription: "   ", experienceLevel: "Beginner" });
        expect(res1.statusCode).toBe(400);

        const res2 = await request(app)
            .post("/api/ai/tasksense/compare")
            .set(validAuth)
            .send({ taskDescription: "Build a dashboard", experienceLevel: "Expert" });
        expect(res2.statusCode).toBe(400);
    });

    test("runs both providers concurrently and returns partial success if one fails", async () => {
        jest.spyOn(geminiService, "analyzeTask").mockResolvedValue({
            provider: "gemini",
            model: "gemini-2.5-flash",
            success: true,
            responseTimeMs: 420,
            data: {
                estimated_hours: { minimum: 4, maximum: 8 },
                difficulty: "Medium",
                effort: "Moderate",
                complexity: "Intermediate",
                required_skills: ["React", "TypeScript"],
                required_resources: ["VS Code"],
                recommendations: ["Step 1", "Step 2", "Step 3"],
                explanation: "Balanced task.",
                assumptions: ["Existing repo setup"]
            },
            error: null
        });

        jest.spyOn(groqService, "analyzeTask").mockResolvedValue({
            provider: "groq",
            model: "openai/gpt-oss-120b",
            success: false,
            responseTimeMs: 180,
            data: null,
            error: "Groq API rate limit exceeded."
        });

        const res = await request(app)
            .post("/api/ai/tasksense/compare")
            .set(validAuth)
            .send({
                taskDescription: "Implement TaskSense comparison UI",
                experienceLevel: "Intermediate",
                additionalRequirements: "Must support dark mode"
            });

        expect(res.statusCode).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.gemini.success).toBe(true);
        expect(res.body.data.gemini.responseTimeMs).toBe(420);
        expect(res.body.data.groq.success).toBe(false);
        expect(res.body.data.groq.error).toContain("rate limit");
    });
});

describe("Tasks API estimatedHours support", () => {
    test("POST /api/tasks persists valid estimatedHours and rejects negative values", async () => {
        const badRes = await request(app)
            .post("/api/tasks")
            .set(validAuth)
            .send({ title: "Bad hours", estimatedHours: -2 });
        expect(badRes.statusCode).toBe(400);

        const okRes = await request(app)
            .post("/api/tasks")
            .set(validAuth)
            .send({ title: "Estimated task", estimatedHours: 6.5 });
        expect(okRes.statusCode).toBe(201);
        expect(okRes.body.data.estimatedHours).toBe(6.5);
    });
});
