# PureBarcodeAI - Kullanılan Teknolojiler (Tech Stack)

## Geliştirme Ortamı & Araçlar
- **Antigravity Editor:** Projenin mantığını kurmak, problemleri çözmek ve AI destekli hızlı kod yazmak için ana geliştirme ortamı olarak kullanıldı.
- **Vite.js:** Kodların hızlı bir şekilde derlenmesi ve yerel (localhost) geliştirici sunucusunun ayaklandırılması için tercih edildi.

## Frontend (Önyüz)
- **HTML5:** Uygulamanın iskeleti ve anlamsal (semantic) doküman yapısı için kullanıldı.
- **CSS3 (Vanilla):** Modern "Soft UI" (Cam efekti/Glassmorphism, yumuşak gölgeler) tasarım dilini oluşturmak için herhangi bir ekstra CSS framework'ü kullanılmadan, tamamen özel CSS değişkenleri ve animasyonlar ile kodlandı.
- **JavaScript (ES6+):** Dosya/Kamera erişimi, API istekleri, sekme geçişleri ve uygulamanın tüm görsel mantığı dinamik olarak Vanilla JS ile yönetildi.

## Backend & Veri Yönetimi (Serverless)
- Proje ekstra bir Backend sunucusuna **ihtiyaç duymadan** tamamen tarayıcı (Client-Side) üzerinde çalışacak şekilde tasarlandı.
- **Tarayıcı LocalStorage API:** Kullanıcının API anahtarı, kişisel profili, sohbet asistanı geçmişi ve ürün analiz defterindeki "notlar" gibi tüm verileri cihazda güvenle saklamak ve kalıcı kılmak için veri tabanı görevinde (NoSQL formatında JSON olarak) kullanıldı.

## Yapay Zeka (AI)
- **Google Gemini API (Vision & Text):** 
  - Gelişmiş içerik ve görüntü analizi (ürün fotoğrafından metin ve madde çıkarma) işlemleri.
  - Hayvan deneyleri, sağlığa zararlı maddeler ve marka etiği hakkındaki kararların ve yorumların alınması.
  - Soru-cevap (Chatbot) özellikleri için `gemini-2.5-flash` model altyapısı tercih edildi.
- **Marked.js:** Yapay zekadan dönen detaylı sonuçların (kalınlaştırmalar, madde imleri vb.) arayüze okunaklı Markdown formatında yansıtılması için entegre edildi.

## Yayınlama (Deployment)
- **Netlify:** Uygulamayı internete açmak, `.env` çevresel değişkenlerini (Environment Variables) kolayca yönetmek ve kesintisiz global yayın sağlamak için (purebarcodeai.netlify.app) adresinde barındırılıyor.
- **FontAwesome CDN:** Kullanıcı arayüzünü zenginleştiren interaktif vektörel ikonlar için eklendi.