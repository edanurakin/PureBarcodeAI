// Local polyfill for process.env
window.process = { env: {} };

console.log("Using centralized proxy server for API requests.");

// State and API Configuration
let GEMINI_API_KEY = "server_managed";


let SELECTED_MODEL = localStorage.getItem('purebarcode_model') || '';
if (SELECTED_MODEL.includes('1.5-flash') || SELECTED_MODEL.includes('grok')) {
    SELECTED_MODEL = 'models/gemini-2.5-flash';
    localStorage.setItem('purebarcode_model', SELECTED_MODEL);
}
let USER_NAME = localStorage.getItem('purebarcode_user_name') || '';
let USER_EMAIL = localStorage.getItem('purebarcode_user_email') || '';
let USER_SESSION_TOKEN = localStorage.getItem('purebarcode_session') || '';
let ANALYSIS_TYPE = 'brief'; // Default

let chatHistory = [];
try {
    chatHistory = JSON.parse(localStorage.getItem('purebarcode_chat_history')) || [];
} catch (e) { console.error('Chat history parse error', e); }

let notes = [];
try {
    notes = JSON.parse(localStorage.getItem('purebarcode_notes')) || [];
} catch (e) { console.error('Notes parse error', e); }

let currentImageBase64 = null;
let stream = null;

// DOM Elements
const setupOverlay = document.getElementById('setupOverlay');
const appContent = document.getElementById('appContent');
const userNameInput = document.getElementById('userNameInput');
const userEmailInput = document.getElementById('userEmailInput');
const userDisplay = document.getElementById('userDisplay');
const startAppBtn = document.getElementById('startAppBtn');

// New Auth DOM Elements
const sendCodeBtn = document.getElementById('sendCodeBtn');
const emailInputStep = document.getElementById('emailInputStep');
const otpInputStep = document.getElementById('otpInputStep');
const nameInputStep = document.getElementById('nameInputStep');
const otpCodeInput = document.getElementById('otpCodeInput');
const verifyCodeBtn = document.getElementById('verifyCodeBtn');
const backToEmailBtn = document.getElementById('backToEmailBtn');
const otpTimer = document.getElementById('otpTimer');
const resendCodeLink = document.getElementById('resendCodeLink');
const devCodeBanner = document.getElementById('devCodeBanner');
const devCodeVal = document.getElementById('devCodeVal');
const logoutBtn = document.getElementById('logoutBtn');
const loginStepDescription = document.getElementById('loginStepDescription');

// Ayarlar / Settings
const settingsOverlay = document.getElementById('settingsOverlay');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const settingsApiKeyInput = document.getElementById('settingsApiKeyInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const clearDataBtn = document.getElementById('clearDataBtn');
const verifySettingsApiBtn = document.getElementById('verifySettingsApiBtn');
const settingsModelSelection = document.getElementById('settingsModelSelection');
const settingsModelSelect = document.getElementById('settingsModelSelect');

const openCameraBtn = document.getElementById('openCameraBtn');
const cameraView = document.getElementById('cameraView');
const imagePreview = document.getElementById('imagePreview');
const cameraPlaceholder = document.getElementById('cameraPlaceholder');
const fileInput = document.getElementById('fileInput');
const captureBtn = document.getElementById('captureBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const resultsContainer = document.getElementById('resultsContainer');
const analysisLoading = document.getElementById('analysisLoading');
const analysisContent = document.getElementById('analysisContent');

// Tabs
const showChatBtn = document.getElementById('showChatBtn');
const showNotesBtn = document.getElementById('showNotesBtn');
const chatTab = document.getElementById('chatTab');
const notesTab = document.getElementById('notesTab');

// Chat & Notebook
const chatHistoryContainer = document.getElementById('chatHistory');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');
const settingsBtn = document.getElementById('settingsBtn');
const createNewNoteBtn = document.getElementById('createNewNoteBtn');
const notesContainer = document.getElementById('notesContainer');

// Auth helpers and events
let countdownInterval = null;

function resetLoginOverlayUI() {
    emailInputStep.style.display = 'block';
    otpInputStep.style.display = 'none';
    nameInputStep.style.display = 'none';
    devCodeBanner.style.display = 'none';
    loginStepDescription.textContent = "Giriş yapmak veya kaydolmak için e-postanızı girin.";
    if (USER_EMAIL) userEmailInput.value = USER_EMAIL;
    otpCodeInput.value = "";
    clearInterval(countdownInterval);
}

function startOTPTimer() {
    clearInterval(countdownInterval);
    let timeLeft = 5 * 60; // 5 dakikalık geçerlilik süresi
    resendCodeLink.style.display = 'none';
    otpTimer.style.display = 'inline-block';
    
    countdownInterval = setInterval(() => {
        timeLeft--;
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        otpTimer.innerHTML = `<i class="fa-regular fa-clock"></i> ${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
        
        if (timeLeft <= 0) {
            clearInterval(countdownInterval);
            otpTimer.style.display = 'none';
            resendCodeLink.style.display = 'inline-block';
        }
    }, 1000);
}

// 1. E-posta Kodu Gönder
sendCodeBtn.addEventListener('click', async () => {
    const email = userEmailInput.value.trim();
    if (!email || !email.includes('@')) {
        alert("Lütfen geçerli bir e-posta adresi girin.");
        return;
    }
    
    sendCodeBtn.disabled = true;
    sendCodeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Gönderiliyor...';
    
    try {
        const authUrl = window.location.hostname === 'localhost' ? 'http://localhost:3001/api/auth/send-code' : '/api/auth/send-code';
        const response = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        
        const data = await response.json();
        if (response.ok && data.success) {
            // UI Geçişi
            emailInputStep.style.display = 'none';
            otpInputStep.style.display = 'block';
            loginStepDescription.textContent = `${email} adresine gönderilen doğrulama kodunu girin.`;
            
            // SMTP kurulmadıysa devCode göster
            if (data.devCode) {
                devCodeBanner.style.display = 'block';
                devCodeVal.textContent = data.devCode;
            } else {
                devCodeBanner.style.display = 'none';
            }
            
            startOTPTimer();
        } else {
            alert("Hata: " + (data.error || "Kod gönderilemedi."));
        }
    } catch (err) {
        console.error(err);
        alert("Sunucuya bağlanılamadı. Lütfen sunucunun çalıştığından emin olun.");
    } finally {
        sendCodeBtn.disabled = false;
        sendCodeBtn.innerHTML = 'Giriş Kodu Gönder <i class="fa-solid fa-paper-plane"></i>';
    }
});

// 2. Kodu Doğrula
verifyCodeBtn.addEventListener('click', async () => {
    const email = userEmailInput.value.trim();
    const code = otpCodeInput.value.trim();
    if (code.length !== 6) {
        alert("Lütfen 6 haneli doğrulama kodunu tam girin.");
        return;
    }
    
    verifyCodeBtn.disabled = true;
    verifyCodeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Doğrulanıyor...';
    
    try {
        const authUrl = window.location.hostname === 'localhost' ? 'http://localhost:3001/api/auth/verify-code' : '/api/auth/verify-code';
        const response = await fetch(authUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, code })
        });
        
        const data = await response.json();
        if (response.ok && data.success) {
            if (data.registered) {
                // Kayıtlı kullanıcı, direkt giriş yap
                USER_NAME = data.name;
                USER_EMAIL = data.email;
                USER_SESSION_TOKEN = data.sessionToken;
                localStorage.setItem('purebarcode_user_name', USER_NAME);
                localStorage.setItem('purebarcode_user_email', USER_EMAIL);
                localStorage.setItem('purebarcode_session', USER_SESSION_TOKEN);
                
                setupOverlay.style.display = 'none';
                appContent.style.display = 'flex';
                userDisplay.innerHTML = `<i class="fa-solid fa-circle-user"></i> Hoşgeldin, ${USER_NAME}`;
                
                archivePreviousChat();
                renderChatHistory();
                renderNotes();
            } else {
                // Yeni kullanıcı, isim sor
                otpInputStep.style.display = 'none';
                devCodeBanner.style.display = 'none';
                nameInputStep.style.display = 'block';
                loginStepDescription.textContent = "Neredeyse bitti! Profilinizi oluşturun.";
            }
        } else {
            alert("Hata: " + (data.error || "Kod doğrulanamadı."));
        }
    } catch (err) {
        console.error(err);
        alert("Doğrulama sırasında bir hata oluştu.");
    } finally {
        verifyCodeBtn.disabled = false;
        verifyCodeBtn.innerHTML = 'Kodu Doğrula <i class="fa-solid fa-check"></i>';
    }
});

// 3. E-posta ekranına geri dön
backToEmailBtn.addEventListener('click', () => {
    resetLoginOverlayUI();
});

// 4. Tekrar Kod Gönder
resendCodeLink.addEventListener('click', () => {
    sendCodeBtn.click();
});

// 5. Oturumu Kapat (Logout)
logoutBtn.addEventListener('click', () => {
    if (confirm("Çıkış yapmak istediğinize emin misiniz?")) {
        localStorage.removeItem('purebarcode_session');
        USER_SESSION_TOKEN = '';
        location.reload();
    }
});

// Initialize App
async function init() {
    if (GEMINI_API_KEY && !SELECTED_MODEL) {
        SELECTED_MODEL = 'models/gemini-2.5-flash';
        localStorage.setItem('purebarcode_model', SELECTED_MODEL);
    }

    if (!USER_SESSION_TOKEN) {
        setupOverlay.style.display = 'flex';
        appContent.style.display = 'none';
        resetLoginOverlayUI();
    } else {
        // Oturumu doğrula
        try {
            const authUrl = window.location.hostname === 'localhost' ? 'http://localhost:3001/api/auth/verify-session' : '/api/auth/verify-session';
            const response = await fetch(authUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionToken: USER_SESSION_TOKEN })
            });
            const data = await response.json();
            if (response.ok && data.success) {
                USER_NAME = data.name;
                USER_EMAIL = data.email;
                localStorage.setItem('purebarcode_user_name', USER_NAME);
                localStorage.setItem('purebarcode_user_email', USER_EMAIL);
                
                setupOverlay.style.display = 'none';
                appContent.style.display = 'flex';
                userDisplay.innerHTML = `<i class="fa-solid fa-circle-user"></i> Hoşgeldin, ${USER_NAME}`;

                archivePreviousChat();
                renderChatHistory();
                renderNotes();
            } else {
                throw new Error("Geçersiz oturum.");
            }
        } catch (e) {
            console.error("Session verification failed", e);
            localStorage.removeItem('purebarcode_session');
            USER_SESSION_TOKEN = '';
            setupOverlay.style.display = 'flex';
            appContent.style.display = 'none';
            resetLoginOverlayUI();
        }
    }
}

// Archive Chat Logic
function archivePreviousChat() {
    if (chatHistory.length > 0) {
        const hasActualChat = chatHistory.some(m => !m.parts[0].text.startsWith("[Kullanıcı"));
        if (hasActualChat) {
            const date = new Date().toLocaleString('tr-TR');
            const newNote = {
                id: Date.now(),
                title: `Görüşme - ${date}`,
                content: chatHistory.map(m => `${m.role === 'user' ? 'Sen' : 'Asistan'}: ${m.parts[0].text}`).join('\n\n'),
                date: date
            };
            notes.unshift(newNote);
            localStorage.setItem('purebarcode_notes', JSON.stringify(notes));
        }
        // Visual clear is handled by renderChatHistory() not being called with old data if we want
        // But the user asked for "eski konuşmalar çıkmasın". So we clear local state too.
        chatHistory = [];
        localStorage.setItem('purebarcode_chat_history', JSON.stringify(chatHistory));
    }
}

if (startAppBtn) {
    startAppBtn.addEventListener('click', async () => {
        const name = userNameInput.value.trim();
        const email = userEmailInput.value.trim();

        if (!name) {
            alert("Lütfen isminizi girin.");
            return;
        }

        startAppBtn.disabled = true;
        startAppBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Kaydediliyor...';

        try {
            const authUrl = window.location.hostname === 'localhost' ? 'http://localhost:3001/api/auth/register' : '/api/auth/register';
            const response = await fetch(authUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, name })
            });

            const data = await response.json();
            if (response.ok && data.success) {
                USER_NAME = data.name;
                USER_EMAIL = data.email;
                USER_SESSION_TOKEN = data.sessionToken;
                localStorage.setItem('purebarcode_user_name', USER_NAME);
                localStorage.setItem('purebarcode_user_email', USER_EMAIL);
                localStorage.setItem('purebarcode_session', USER_SESSION_TOKEN);

                if (!SELECTED_MODEL) {
                    SELECTED_MODEL = 'models/gemini-2.5-flash';
                    localStorage.setItem('purebarcode_model', SELECTED_MODEL);
                }
                
                setupOverlay.style.display = 'none';
                appContent.style.display = 'flex';
                userDisplay.innerHTML = `<i class="fa-solid fa-circle-user"></i> Hoşgeldin, ${USER_NAME}`;

                archivePreviousChat();
                renderChatHistory();
                renderNotes();
            } else {
                alert("Hata: " + (data.error || "Kayıt işlemi başarısız."));
            }
        } catch (err) {
            console.error(err);
            alert("Kayıt sırasında sunucu hatası oluştu.");
        } finally {
            startAppBtn.disabled = false;
            startAppBtn.innerHTML = 'Kaydı Tamamla <i class="fa-solid fa-arrow-right"></i>';
        }
    });
}

settingsBtn.addEventListener('click', () => {
    // API anahtarını input'a yükle ve aç
    settingsApiKeyInput.value = localStorage.getItem('purebarcode_api_key') || GEMINI_API_KEY || '';
    settingsModelSelection.style.display = 'none';
    settingsOverlay.style.display = 'flex';

    // Yüklü bir anahtar varsa otomatik modelleri getir.
    if (settingsApiKeyInput.value) {
        verifySettingsApiBtn.click();
    }
});

closeSettingsBtn.addEventListener('click', () => {
    settingsOverlay.style.display = 'none';
});

verifySettingsApiBtn.addEventListener('click', async () => {
    const key = settingsApiKeyInput.value.trim() || GEMINI_API_KEY;
    if (!key) {
        alert("Lütfen bir API anahtarı girin.");
        return;
    }

    verifySettingsApiBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
    verifySettingsApiBtn.disabled = true;

    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
        const data = await res.json();

        if (data.error) throw new Error(data.error.message);
        if (!data.models) throw new Error("Modeller çekilemedi. Bağlantıyı kontrol edin.");

        const models = data.models.filter(m => m && m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent'));

        settingsModelSelect.innerHTML = '';
        models.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.name;
            opt.textContent = `${m.displayName} (${m.name.split('/')[1]})`;
            if (SELECTED_MODEL === m.name) opt.selected = true;
            settingsModelSelect.appendChild(opt);
        });

        if (!Array.from(settingsModelSelect.options).find(o => o.value === SELECTED_MODEL)) {
            const preferred = models.find(m => m.name.includes('flash') && !m.name.includes('vision'))
                || models.find(m => m.name.includes('pro') && !m.name.includes('vision'));
            if (preferred) settingsModelSelect.value = preferred.name;
        }

        settingsModelSelection.style.display = 'block';
    } catch (err) {
        alert("API Anahtarı geçersiz veya kotalı olabilir:\n" + err.message);
        settingsModelSelection.style.display = 'none';
    } finally {
        verifySettingsApiBtn.innerHTML = '<i class="fa-solid fa-rotate"></i>';
        verifySettingsApiBtn.disabled = false;
    }
});

saveSettingsBtn.addEventListener('click', () => {
    const newKey = settingsApiKeyInput.value.trim();
    if (newKey) {
        GEMINI_API_KEY = newKey;
        localStorage.setItem('purebarcode_api_key', newKey);
    } else {
        localStorage.removeItem('purebarcode_api_key');
    }

    if (settingsModelSelection.style.display === 'block' && settingsModelSelect.value) {
        SELECTED_MODEL = settingsModelSelect.value;
        localStorage.setItem('purebarcode_model', SELECTED_MODEL);
    }

    settingsOverlay.style.display = 'none';
    alert("Ayarlar kaydedildi!");
});

if (clearDataBtn) {
    clearDataBtn.addEventListener('click', () => {
        if (confirm("Tüm profil verileriniz temizlensin mi? Bu işlem geri alınamaz!")) {
            localStorage.clear();
            location.reload();
        }
    });
}


// Camera and File Handling
openCameraBtn.addEventListener('click', async () => {
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        cameraView.srcObject = stream;
        cameraView.style.display = 'block';
        imagePreview.style.display = 'none';
        cameraPlaceholder.style.display = 'none';
        captureBtn.style.display = 'inline-flex';
        openCameraBtn.style.display = 'none';
        
        // Kamera açıldığında analiz butonu tıklanabilir olsun ve eski resmi sıfırlayalım
        currentImageBase64 = null;
        analyzeBtn.disabled = false;
    } catch (err) {
        alert("Kameraya erişilemedi: " + err.message);
    }
});

captureBtn.addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    canvas.width = cameraView.videoWidth;
    canvas.height = cameraView.videoHeight;
    canvas.getContext('2d').drawImage(cameraView, 0, 0);

    currentImageBase64 = canvas.toDataURL('image/jpeg').split(',')[1];
    imagePreview.src = 'data:image/jpeg;base64,' + currentImageBase64;

    if (stream) stream.getTracks().forEach(track => track.stop());
    cameraView.style.display = 'none';
    imagePreview.style.display = 'block';
    captureBtn.style.display = 'none';
    openCameraBtn.style.display = 'inline-flex';
    openCameraBtn.innerHTML = '<i class="fa-solid fa-camera"></i> Tekrar Çek';
    analyzeBtn.disabled = false;
});

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            currentImageBase64 = event.target.result.split(',')[1];
            imagePreview.src = event.target.result;
            imagePreview.style.display = 'block';
            cameraView.style.display = 'none';
            cameraPlaceholder.style.display = 'none';
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
                captureBtn.style.display = 'none';
                openCameraBtn.style.display = 'inline-flex';
            }
            analyzeBtn.disabled = false;
        };
        reader.readAsDataURL(file);
    }
});

// Analysis Type Selection
const analysisRadios = document.querySelectorAll('input[name="analysisType"]');
analysisRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
        ANALYSIS_TYPE = e.target.value;
    });
});

// AI Analysis Logic
analyzeBtn.addEventListener('click', async () => {
    // Kullanıcı fotoğraf çekmeden doğrudan Analiz Et'e basarsa otomatik çekim yap.
    if (cameraView.srcObject && cameraView.style.display === 'block' && !currentImageBase64) {
        captureBtn.click();
    }

    if (!currentImageBase64) return;

    resultsContainer.style.display = 'block';
    analysisLoading.style.display = 'flex';
    analysisContent.style.display = 'none';
    analyzeBtn.disabled = true;

    const typeInstruction = ANALYSIS_TYPE === 'brief'
        ? "Lütfen oldukça KISA ve ÖZ bir analiz yap. Sadece en kritik bilgileri, içerik riskini ve etik durumunu birer cümleyle belirt."
        : "Lütfen KAPSAMLI bir analiz yap. İçerikleri detaylandır, markanın etik geçmişini (hayvan deneyi, çocuk işçi vb.) derinlemesine incele ve geniş tavsiyeler ver.";

    const basePrompt = `
        Sen "PureBarcode AI" adında akıllı bir ürün inceleme asistanısın. 
        Kullanıcı sana bir ürün fotoğrafı gönderdi.
        
        ${typeInstruction}

        Lütfen şu kurallara uy:
        1. Marka **hayvan deneyleri yapıyorsa**, **çocuk işçi çalıştırıyorsa** veya **içeriği sağlığa zararlıysa** yanıtının en başında mutlaka şunu ekle: [RED_LIST: Sebep] 
        2. Ürünün adını ve amacını belirle.
        3. İçerik ve Etik durumunu değerlendir.
        4. Olumlu/Olumsuz kanaatini söyle ve alternatif öner.
        5. Markdown formatını başlıklar ve kalın yazılar kullanarak şık bir şekilde hazırla.
    `;

    try {
        if (!GEMINI_API_KEY) {
            console.log("Using server proxy");
        }

        const promptArray = [
            { text: basePrompt },
            { inlineData: { mimeType: "image/jpeg", data: currentImageBase64 } }
        ];

        const reqBody = {
            contents: [{ role: "user", parts: promptArray }],
            model: SELECTED_MODEL
        };

        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3001/api/generate' : '/.netlify/functions/generate';
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody)
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error);

        let mdText = data.text;
        if (!mdText) {
            throw new Error("Yapay zeka geçerli bir yanıt döndüremedi veya boş yanıt verdi.");
        }

        // Handle Red List Warning UI
        let redListHtml = '';
        if (mdText.includes('[RED_LIST:')) {
            const match = mdText.match(/\[RED_LIST:\s*([^\]]+)\]/);
            const reason = match ? match[1] : 'Etik olmayan uygulamalar tespit edildi!';
            mdText = mdText.replace(/\[RED_LIST:[^\]]+\]/, '').trim();
            redListHtml = `
                <div class="red-list-warning">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <div>
                        <b>KRİTİK UYARI:</b> Bu marka/ürün kırmızı listededir. <br/>
                        <small>Gerekçe: ${reason}</small>
                    </div>
                </div>
            `;
        }

        analysisContent.innerHTML = redListHtml + marked.parse(mdText);
        addMessageToChat('system', "Son incelenen ürün hakkında notlar aldım. Detay sormak istersen buradayım!");

        // Add to notebook automatically
        saveNote(`Analiz: ${new Date().toLocaleTimeString()}`, mdText);

    } catch (err) {
        if (err.message === 'Failed to fetch' || err.message.includes('fetch')) {
            analysisContent.innerHTML = `<div style="color:var(--danger)">Hata: Yapay zeka sunucusuna ulaşılamıyor. ("Failed to fetch")<br/><br/>Olası Sebepler:<br/>1. İnternet bağlantınız koptu.<br/>2. Tarayıcınızda veya sisteminizde Google servislerini engelleyen bir eklenti (AdBlock, VPN vb.) var.<br/>3. API Anahtarınız hatalı veya tanımlanamadı.</div>`;
        } else {
            analysisContent.innerHTML = `<div style="color:var(--danger)">Hata: ${err.message}</div>`;
        }
    } finally {
        analysisLoading.style.display = 'none';
        analysisContent.style.display = 'block';
        analyzeBtn.disabled = false;
    }
});

// Chat Output
function addMessageToChat(role, text) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role === 'user' ? 'user-msg' : 'system-msg'}`;
    const icon = role === 'user' ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-robot"></i>';
    let htmlContent = role === 'model' || role === 'system' ? marked.parse(text) : text;

    msgDiv.innerHTML = `
        <div class="msg-avatar">${icon}</div>
        <div class="msg-bubble">${htmlContent}</div>
    `;
    chatHistoryContainer.appendChild(msgDiv);
    chatHistoryContainer.scrollTop = chatHistoryContainer.scrollHeight;
}

function saveToHistory(role, text) {
    chatHistory.push({ role, parts: [{ text }] });
    if (chatHistory.length > 20) chatHistory.shift();
    localStorage.setItem('purebarcode_chat_history', JSON.stringify(chatHistory));
}

function renderChatHistory() {
    chatHistoryContainer.innerHTML = '';
    addMessageToChat('system', `Merhaba ${USER_NAME}! Ben PureBarcode AI. Bugün hangi ürünü veya markayı inceleyelim?`);
}

// AI Chat Logic
sendChatBtn.addEventListener('click', async () => {
    const message = chatInput.value.trim();
    if (!message) return;

    addMessageToChat('user', message);
    chatInput.value = '';

    const typingDiv = document.createElement('div');
    typingDiv.className = 'message system-msg';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
        <div class="msg-avatar"><i class="fa-solid fa-robot"></i></div>
        <div class="msg-bubble" style="opacity: 0.7"><i class="fa-solid fa-ellipsis add-pulse"></i> Düşünüyor...</div>
    `;
    chatHistoryContainer.appendChild(typingDiv);
    chatHistoryContainer.scrollTop = chatHistoryContainer.scrollHeight;

    const instruction = `Sen "PureBarcode AI" adında bir yapay zeka asistanısın. Kozmetik, gıda ve temizlik ürünlerinin içeriklerini yorumlar, hayvan deneyleri (cruelty-free) ve marka etiği (çocuk işçi vb.) hakkında bilgi verirsin. Güvensiz veya etik olmayan markalar için net uyarılarda bulun. Her zaman sağlıklı/cruelty-free alternatifler öner. Kullanıcının adı: ${USER_NAME}. Samimi ve bilgilendirici ol. Markdown formatını kullan.`;

    try {
        if (!GEMINI_API_KEY) {
            throw new Error("API Anahtarı bulunamadı! Lütfen '.env' dosyanızın içeriğini kontrol edin veya bir üst klasörde olduğundan emin olun.");
        }

        let apiMessages = [];
        chatHistory.forEach(m => apiMessages.push({ role: m.role === 'system' ? 'model' : m.role, parts: m.parts }));
        apiMessages.push({ role: 'user', parts: [{ text: message }] });

        const reqBody = { contents: apiMessages, model: SELECTED_MODEL };
        if (SELECTED_MODEL.includes('1.5') || SELECTED_MODEL.includes('2.5') || SELECTED_MODEL.includes('pro')) {
            reqBody.systemInstruction = {
                role: "system",
                parts: [{ text: instruction }]
            };
        }

        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3001/api/generate' : '/.netlify/functions/generate';
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody)
        });

        const data = await response.json();
        document.getElementById('typingIndicator')?.remove();
        if (data.error) throw new Error(data.error);

        const replyText = data.text;
        if (!replyText) {
            throw new Error("Yapay zeka geçerli bir yanıt döndüremedi veya boş yanıt verdi.");
        }
        saveToHistory('user', message);
        saveToHistory('model', replyText);
        addMessageToChat('model', replyText);

    } catch (err) {
        document.getElementById('typingIndicator')?.remove();
        if (err.message === 'Failed to fetch' || err.message.includes('fetch')) {
            addMessageToChat('system', `<span style="color:var(--danger)">Hata: Sunucuya bağlantı sağlanamadı (Failed to fetch). İnternet bağlantınızı veya eklentilerinizi kontrol edin.</span>`);
        } else {
            addMessageToChat('system', `<span style="color:var(--danger)">Hata: ${err.message}</span>`);
        }
    }
});

chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatBtn.click();
    }
});

// Tab Switching
showChatBtn.addEventListener('click', () => {
    showChatBtn.classList.add('active');
    showNotesBtn.classList.remove('active');
    chatTab.style.display = 'flex';
    notesTab.style.display = 'none';
});

showNotesBtn.addEventListener('click', () => {
    showNotesBtn.classList.add('active');
    showChatBtn.classList.remove('active');
    chatTab.style.display = 'none';
    notesTab.style.display = 'flex';
    renderNotes();
});

// Notebook CRUD
function saveNote(title, content) {
    const date = new Date().toLocaleString('tr-TR');
    notes.unshift({ id: Date.now(), title, content, date });
    localStorage.setItem('purebarcode_notes', JSON.stringify(notes));
    renderNotes();
}

function renderNotes() {
    notesContainer.innerHTML = '';
    if (notes.length === 0) {
        notesContainer.innerHTML = `
            <div class="empty-notes">
                <i class="fa-solid fa-ghost"></i>
                <p>Henüz bir notun yok. Analizlerin buraya otomatik kaydedilebildiği gibi, yeni notlar da oluşturabilirsin.</p>
            </div>`;
        return;
    }

    notes.forEach(note => {
        const card = document.createElement('div');
        card.className = 'note-card';
        card.innerHTML = `
            <div class="note-header">
                <input type="text" class="note-title" value="${note.title}" placeholder="Yeni Not" onchange="window.updateNoteTitle(${note.id}, this.value)">
                <div class="note-actions">
                    <button class="icon-btn" onclick="window.deleteNote(${note.id})" title="Sil"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
            <textarea class="note-content-input" 
                      onfocus="this.style.height = this.scrollHeight + 'px';" 
                      onblur="this.style.height = '80px'; this.scrollTop = 0;" 
                      oninput="this.style.height = 'auto'; this.style.height = this.scrollHeight + 'px'; window.updateNoteContent(${note.id}, this.value)" 
                      placeholder="Notunuzu buraya yazın..."
                      style="height: 80px;"></textarea>
            <span class="note-date">${note.date}</span>
        `;
        notesContainer.appendChild(card);
        // Değeri innerHTML yerine value olarak atayarak markdown/html kaçış sorunlarını önle
        const textarea = card.querySelector('.note-content-input');
        textarea.value = note.content;
    });
}

// Global scope for onclick handlers
window.updateNoteContent = (id, newContent) => {
    const note = notes.find(n => n.id === id);
    if (note) {
        note.content = newContent;
        localStorage.setItem('purebarcode_notes', JSON.stringify(notes));
    }
};

// Global scope for onclick handlers
window.updateNoteTitle = (id, newTitle) => {
    const note = notes.find(n => n.id === id);
    if (note) {
        note.title = newTitle;
        localStorage.setItem('purebarcode_notes', JSON.stringify(notes));
    }
};

window.deleteNote = (id) => {
    if (confirm('Bu notu silmek istediğinize emin misiniz?')) {
        notes = notes.filter(n => n.id !== id);
        localStorage.setItem('purebarcode_notes', JSON.stringify(notes));
        renderNotes();
    }
};

createNewNoteBtn.addEventListener('click', () => {
    saveNote('', '');
});

// Start
init();
