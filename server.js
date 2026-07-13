import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

dotenv.config();

// OTP Temporary Storage and Local DB
const otpStorage = {}; // { email: { code, expiresAt } }
const USERS_FILE = path.resolve("./users.json");

function loadUsers() {
    if (!fs.existsSync(USERS_FILE)) {
        fs.writeFileSync(USERS_FILE, JSON.stringify({}, null, 2));
    }
    try {
        return JSON.parse(fs.readFileSync(USERS_FILE, "utf-8"));
    } catch (err) {
        console.error("Error reading users file:", err);
        return {};
    }
}

function saveUsers(users) {
    try {
        fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
    } catch (err) {
        console.error("Error writing users file:", err);
    }
}

// Mail Transporter Config
const smtpConfig = {
    host: process.env.SMTP_HOST || "",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
        user: process.env.SMTP_USER || "",
        pass: process.env.SMTP_PASS || ""
    }
};

let transporter = null;
if (smtpConfig.host && smtpConfig.auth.user) {
    transporter = nodemailer.createTransport(smtpConfig);
    console.log("SMTP configured successfully.");
} else {
    console.log("SMTP not configured. Verification codes will be printed to console.");
}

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

// API Auth: Send Code
app.post("/api/auth/send-code", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes("@")) {
        return res.status(400).json({ error: "Geçersiz e-posta adresi." });
    }
    
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 dakikalık geçerlilik süresi
    
    const lowerEmail = email.toLowerCase().trim();
    otpStorage[lowerEmail] = { code, expiresAt };
    
    console.log(`\n[AUTH] E-posta: ${lowerEmail} -> Doğrulama Kodu: ${code}\n`);
    
    let emailSent = false;
    if (transporter) {
        try {
            await transporter.sendMail({
                from: process.env.SMTP_FROM || `"PureBarcode AI" <${smtpConfig.auth.user}>`,
                to: lowerEmail,
                subject: "PureBarcode AI Giriş Doğrulama Kodu",
                text: `PureBarcode AI uygulamasına giriş yapmak için doğrulama kodunuz: ${code}\nBu kod 5 dakika boyunca geçerlidir.`,
                html: `
                    <div style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #ddd; border-radius: 10px;">
                        <h2 style="color: #10B981; border-bottom: 2px solid #10B981; padding-bottom: 10px;">PureBarcode AI Giriş</h2>
                        <p>Uygulamaya güvenli bir şekilde giriş yapmak için aşağıdaki doğrulama kodunu kullanın:</p>
                        <div style="background: #f4f4f5; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #10B981; border-radius: 5px; margin: 20px 0;">
                            ${code}
                        </div>
                        <p style="font-size: 12px; color: #666;">Bu kod 5 dakika boyunca geçerlidir. Eğer bu talebi siz yapmadıysanız bu e-postayı dikkate almayabilirsiniz.</p>
                    </div>
                `
            });
            emailSent = true;
        } catch (err) {
            console.error("E-posta gönderimi başarısız:", err);
        }
    }
    
    res.json({ success: true, emailSent, devCode: emailSent ? null : code });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API Auth: Verify Code
app.post("/api/auth/verify-code", (req, res) => {
  try {
    const { email, code } = req.body;
    const lowerEmail = email ? email.toLowerCase().trim() : "";
    
    if (!lowerEmail || !code) {
        return res.status(400).json({ error: "E-posta ve doğrulama kodu gereklidir." });
    }
    
    const record = otpStorage[lowerEmail];
    if (!record) {
        return res.status(400).json({ error: "Lütfen önce kod isteyin." });
    }
    
    if (Date.now() > record.expiresAt) {
        delete otpStorage[lowerEmail];
        return res.status(400).json({ error: "Doğrulama kodunun süresi dolmuş." });
    }
    
    if (record.code !== code) {
        return res.status(400).json({ error: "Hatalı doğrulama kodu." });
    }
    
    // Doğrulama başarılı, kodu temizle
    delete otpStorage[lowerEmail];
    
    const users = loadUsers();
    const user = users[lowerEmail];
    
    if (user) {
        const sessionToken = Buffer.from(`${lowerEmail}:${Date.now()}`).toString("base64");
        user.sessionToken = sessionToken;
        users[lowerEmail] = user;
        saveUsers(users);
        
        res.json({ 
            success: true, 
            registered: true,
            name: user.name,
            email: user.email,
            sessionToken
        });
    } else {
        res.json({
            success: true,
            registered: false,
            email: lowerEmail
        });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API Auth: Register User
app.post("/api/auth/register", (req, res) => {
  try {
    const { email, name } = req.body;
    const lowerEmail = email ? email.toLowerCase().trim() : "";
    const trimmedName = name ? name.trim() : "";
    
    if (!lowerEmail || !trimmedName) {
        return res.status(400).json({ error: "E-posta ve isim bilgisi gereklidir." });
    }
    
    const users = loadUsers();
    const sessionToken = Buffer.from(`${lowerEmail}:${Date.now()}`).toString("base64");
    
    users[lowerEmail] = {
        email: lowerEmail,
        name: trimmedName,
        sessionToken,
        createdAt: new Date().toISOString()
    };
    saveUsers(users);
    
    res.json({
        success: true,
        name: trimmedName,
        email: lowerEmail,
        sessionToken
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API Auth: Verify Session
app.post("/api/auth/verify-session", (req, res) => {
  try {
    const { sessionToken } = req.body;
    if (!sessionToken) {
        return res.status(401).json({ error: "Oturum anahtarı eksik." });
    }
    
    const users = loadUsers();
    const user = Object.values(users).find(u => u.sessionToken === sessionToken);
    
    if (!user) {
        return res.status(401).json({ error: "Geçersiz oturum." });
    }
    
    res.json({
        success: true,
        name: user.name,
        email: user.email
    });
  } catch (error) {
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