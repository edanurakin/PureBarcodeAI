import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json({ limit: "50mb" })); // Fotoğraf yükleneceği için dosya boyutu limitini artırdık
// CORS Headers
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

// Statik dosyaları sun (index.html, style.css, app.js vb.)
app.use(express.static("."));

// .env dosyasındaki isme göre API Key al (VITE_GET_API_KEY veya GEMINI_API_KEY)
const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GET_API_KEY || process.env.GROK_API_KEY || process.env.VITE_GROK_API_KEY || process.env.NEXT_PUBLIC_GROK_API_KEY;
if (!apiKey) {
    console.error("HATA: .env dosyasında API anahtarı bulunamadı!");
}

const genAI = new GoogleGenerativeAI(apiKey);

app.post("/api/generate", async (req, res) => {
  try {
    // Frontend'den model ismi gelebilir, gelmezse varsayılan
    const modelId = req.body.model ? req.body.model.replace('models/', '') : "gemini-1.5-flash";
    
    // Modelin tanımlanması
    const model = genAI.getGenerativeModel({ 
        model: modelId,
        systemInstruction: req.body.systemInstruction ? req.body.systemInstruction : undefined
    });

    let result;
    // Eğer frontend doğrudan prompt array'i, objesi ya da contents yolluyorsa
    if (req.body.contents) {
        result = await model.generateContent({ contents: req.body.contents });
    } else {
        result = await model.generateContent(req.body.prompt);
    }

    res.json({
      text: result.response.text()
    });
  } catch (error) {
    console.error("API Hatası:", error.message);
    res.status(500).json({ error: error.message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`Sunucu Başladı! `);
    console.log(`Uygulamanızı şuradan açabilirsiniz: http://localhost:${PORT}`);
    console.log(`======================================================\n`);
});