import { GoogleGenerativeAI } from "@google/generative-ai";

export const handler = async (event) => {
    // Sadece POST isteklerine izin ver
    if (event.httpMethod === "OPTIONS") {
        return {
            statusCode: 200,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type",
            },
            body: "",
        };
    }

    if (event.httpMethod !== "POST") {
        return { statusCode: 405, body: "Method Not Allowed" };
    }

    // Netlify Environment Variables'dan API anahtarını al
    const apiKey =
        process.env.GEMINI_API_KEY ||
        process.env.VITE_GET_API_KEY ||
        process.env.GROK_API_KEY ||
        process.env.VITE_GROK_API_KEY ||
        process.env.NEXT_PUBLIC_GROK_API_KEY;

    if (!apiKey) {
        return {
            statusCode: 500,
            headers: { "Access-Control-Allow-Origin": "*" },
            body: JSON.stringify({ error: "API anahtarı sunucuda tanımlanmamış. Netlify Environment Variables'a ekleyin." }),
        };
    }

    try {
        const reqBody = JSON.parse(event.body);
        const genAI = new GoogleGenerativeAI(apiKey);

        const modelId = reqBody.model
            ? reqBody.model.replace("models/", "")
            : "gemini-1.5-flash";

        const model = genAI.getGenerativeModel({
            model: modelId,
            systemInstruction: reqBody.systemInstruction || undefined,
        });

        let result;
        if (reqBody.contents) {
            result = await model.generateContent({ contents: reqBody.contents });
        } else {
            result = await model.generateContent(reqBody.prompt);
        }

        return {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
            },
            body: JSON.stringify({ text: result.response.text() }),
        };
    } catch (error) {
        console.error("Netlify Function Hatası:", error.message);
        return {
            statusCode: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
            },
            body: JSON.stringify({ error: error.message }),
        };
    }
};
