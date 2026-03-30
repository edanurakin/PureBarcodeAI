// Local polyfill for process.env
window.process = { env: {} };

console.log(import.meta.env);

async function loadEnv() {
    const parseEnv = (text) => {
        text.split('\n').forEach(line => {
            const parts = line.split('=');
            if (parts.length >= 2) {
                let key = parts[0].trim();
                let val = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
                window.process.env[key] = val;
            }
        });
    };

    try {
        let res = await fetch('.env');
        if (res.ok) {
            parseEnv(await res.text());
            return;
        }
    } catch (e) { }

    try {
        // Fallback to parent directory in case .env is one level up (very common in these projects)
        let res = await fetch('../.env');
        if (res.ok) {
            parseEnv(await res.text());
        }
    } catch (e) { }
}

await loadEnv();

// State and API Configuration
const DEFAULT_API_KEY = '';
let GEMINI_API_KEY = DEFAULT_API_KEY;

try {
    GEMINI_API_KEY = import.meta.env.NEXT_PUBLIC_GEMINI_API_KEY || import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.NEXT_PUBLIC_GROK_API_KEY || import.meta.env.VITE_GROK_API_KEY || DEFAULT_API_KEY;
} catch (e) {
    if (window.process?.env?.NEXT_PUBLIC_GEMINI_API_KEY) {
        GEMINI_API_KEY = window.process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    } else if (window.process?.env?.VITE_GEMINI_API_KEY) {
        GEMINI_API_KEY = window.process.env.VITE_GEMINI_API_KEY;
    } else if (window.process?.env?.GEMINI_API_KEY) {
        GEMINI_API_KEY = window.process.env.GEMINI_API_KEY;
    } else if (window.process?.env?.NEXT_PUBLIC_GROK_API_KEY) {
        GEMINI_API_KEY = window.process.env.NEXT_PUBLIC_GROK_API_KEY;
    } else if (window.process?.env?.VITE_GROK_API_KEY) {
        GEMINI_API_KEY = window.process.env.VITE_GROK_API_KEY;
    } else if (window.process?.env?.GROK_API_KEY) {
        GEMINI_API_KEY = window.process.env.GROK_API_KEY;
    }
}
if (!GEMINI_API_KEY) {
    GEMINI_API_KEY = localStorage.getItem('purebarcode_api_key') || DEFAULT_API_KEY;
}

// Sanitize just in case it contains spaces or quotes
if (GEMINI_API_KEY) {
    GEMINI_API_KEY = GEMINI_API_KEY.replace(/[\r\n"' ]/g, '');
}

let SELECTED_MODEL = localStorage.getItem('purebarcode_model') || '';
if (SELECTED_MODEL.includes('1.5-flash') || SELECTED_MODEL.includes('grok')) {
    SELECTED_MODEL = 'models/gemini-2.5-flash';
    localStorage.setItem('purebarcode_model', SELECTED_MODEL);
}
let USER_NAME = localStorage.getItem('purebarcode_user_name') || '';
let USER_EMAIL = localStorage.getItem('purebarcode_user_email') || '';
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

// Initialize App
function init() {
    if (GEMINI_API_KEY && !SELECTED_MODEL) {
        SELECTED_MODEL = 'models/gemini-2.5-flash';
        localStorage.setItem('purebarcode_model', SELECTED_MODEL);
    }

    if (!USER_NAME) {
        setupOverlay.style.display = 'flex';
        appContent.style.display = 'none';
        if (USER_NAME) userNameInput.value = USER_NAME;
        if (USER_EMAIL) userEmailInput.value = USER_EMAIL;
    } else {
        setupOverlay.style.display = 'none';
        appContent.style.display = 'flex';
        userDisplay.innerHTML = `<i class="fa-solid fa-circle-user"></i> Hoşgeldin, ${USER_NAME}`;

        archivePreviousChat();
        renderChatHistory();
        renderNotes();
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

// Legacy API Verification removed

if (startAppBtn) {
    startAppBtn.addEventListener('click', () => {
        const name = userNameInput.value.trim();
        const email = userEmailInput.value.trim();

        if (!name) {
            alert("Lütfen isminizi girin.");
            return;
        }

        USER_NAME = name;
        USER_EMAIL = email;
        localStorage.setItem('purebarcode_user_name', USER_NAME);
        localStorage.setItem('purebarcode_user_email', USER_EMAIL);

        if (!SELECTED_MODEL) {
            SELECTED_MODEL = 'models/gemini-2.5-flash';
            localStorage.setItem('purebarcode_model', SELECTED_MODEL);
        }
        init();
    });
}
init();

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
            throw new Error("API Anahtarı bulunamadı! Lütfen '.env' dosyanızın içeriğini kontrol edin veya bir üst klasörde olduğundan emin olun.");
        }

        const promptArray = [
            { text: basePrompt },
            { inlineData: { mimeType: "image/jpeg", data: currentImageBase64 } }
        ];

        let modelPath = SELECTED_MODEL;
        if (!modelPath.startsWith('models/')) {
            modelPath = 'models/' + modelPath;
        }

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/${modelPath}:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [
                    {
                        role: "user",
                        parts: promptArray
                    }
                ]
            })
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));

        let mdText = data.candidates?.[0]?.content?.parts?.[0]?.text;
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
                parts: [{ text: instruction }]
            };
        }

        let modelPath = SELECTED_MODEL;
        if (!modelPath.startsWith('models/')) {
            modelPath = 'models/' + modelPath;
        }

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/${modelPath}:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody)
        });

        const data = await response.json();
        document.getElementById('typingIndicator')?.remove();
        if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));

        const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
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
