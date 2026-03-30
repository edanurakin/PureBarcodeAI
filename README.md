# PureBarcodeAI

## Problem 
Günlük hayatta kullandığımız kozmetik, gıda ve temizlik ürünlerinin içerikleri çoğu zaman oldukça karmaşıktır ve tüketicilerin bu maddelerin sağlıklarını nasıl etkileyeceğini anlaması güçtür. Dahası, ürünlerin arka planında markaların hayvan deneyleri (cruelty-free olup olmadığı) veya çocuk işçi çalıştırmak gibi etik dışı uygulamalarının olup olmadığını tespit etmek sıradan bir tüketici için çok fazla zaman alan ve şeffaflıktan uzak bir süreçtir. 

## Çözüm 
**PureBarcodeAI**, tüketicilere şeffaflık ve sağlık sunmayı hedefleyen akıllı bir yapay zeka analiz platformudur. Kullanıcılar kameradan ya da cihazlarından ürün fotoğrafı veya barkodu yüklediğinde **Google Gemini AI** modeli devreye girer; ürünü teşhis eder, içerdiği riskli veya zararlı maddeleri süzgeçten geçirir ve markanın etik karnesini detaylıca çıkarır. 

Eğer ürün kırmızı listedeyse (hayvan deneyi vs.), uygulama anında kritik uyarılar verir ve entegre edilmiş **Akıllı Asistan Sohbet** bölümü sayesinde kullanıcıya çok daha sağlıklı ve etik standartlara (ör. cruelty-free) uyan alternatif ürünler önerir. Uygulama aynı zamanda analiz edilen ürünün içerik notlarını cihazınızda saklar ve kişiselleştirilmiş profil üzerinden kolay kullanılabilir modern bir (Soft UI) arayüz deneyimi sunar. Ayrıca kullanıcı notlar kısmında alışveriş listesi, markalarla ilgili notlar, kırmızı liste ürünler gibi notlar açarak kendi kişisel veri tabanını oluşturabilir.

## Canlı Demo 
- **Yayın Linki:** https://purebarcode-ai.netlify.app/
- **Demo Video:**  https://youtu.be/Wfn3pAwwTpI

## Kullanılan Teknolojiler
- **Frontend:** HTML5, Modern CSS3 (CSS Değişkenleri, Animasyonlar), Vanilla JavaScript (ES6+ Modül yapısı)
- **Yapay Zeka:** Google Gemini REST API (Gemini 2.5 Flash, 1.5 vb.)
- **Veri Saklama:** Tarayıcı Local Storage API (Profil, Sohbet Geçmişi, Analiz Notları için)
- **Araçlar ve Kütüphaneler:** Marked.js (AI'ın döndürdüğü Markdown'ı ekrana işlemek için), FontAwesome (İkonlar), Vite.js (Geliştirici ortamı).

## Nasıl Çalıştırılır? 
Bu projeyi kendi ortamınızda test etmek için aşağıdaki adımları izleyebilirsiniz:

1. **Projeyi indirin ve terminalden klasöre gidin:**
   Projeyi indirdiğiniz dizin içerisinde bir terminal (komut satırı) açın.

2. **Gereksinimleri kurun:**
   ```bash
   npm install
   ```

3. **API Anahtarını ayarlayın:**
   Proje ana dizininde `.env` (başı noktalı) isminde bir dosya oluşturun ve Google'dan ücretsiz edinebileceğiniz Gemini API anahtarınızı içine yazıp kaydedin:
   ```env
   VITE_GEMINI_API_KEY=buraya_google_gemini_api_anahtarinizi_yaziniz
   ```
   *(Alternatif olarak: Uygulamayı açtıktan sonra doğrudan üst menüdeki "Ayarlar" sayfasından da API anahtarınızı yapıştırabilirsiniz, bilgileri cihazınızda şifrelemeden saklayacaktır.)*

4. **Uygulamayı başlatın:**
   ```bash
   npm run dev
   ```

5. **Kullanıma başlayın:**
   Terminalde ekrana gelen `Htttp://localhost:...` bağlantısını tarayıcınızda (Chrome, Safari vb.) açın. Artık **PureBarcodeAI** platformunu tam teşekküllü test edebilirsiniz!

## 📝 Geri Bildirim & Kullanıcı Anketi
Kullanıcı deneyimi araştırmamın bir parçası olmak isterseniz, aşağıdaki anket linki üzerinden düşüncelerinizi ve ihtiyaçlarınızı benimle paylaşabilirsiniz!
- **Kullanıcı Anketi Linki:** https://forms.gle/FuFMBKY2p1qBv94Z7
