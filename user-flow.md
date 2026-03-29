# 🔄 Kullanıcı Akışı (User Flow)

## Akış Diyagramı (Mermaid Formatında)
```mermaid
flowchart TD
    A([Web Uygulamasına Giriş]) --> B{Kullanıcı Tanımlı mı?}
    B -- Hayır --> C[Kurulum Ekranı: İsim, E-posta Girilir]
    C --> D[Uygulama Ana Sayfası Soft UI Tarafından Yüklenir]
    B -- Evet --> D
    
    D --> E[Kamera veya Dosya Yükleyici ile Ürün/Barkod Görseli Sağlanır]
    E --> F[Analiz Tercihi Seçilir: 'Hızlı Özet' veya 'Detaylı İnceleme']
    F --> G("⚡ Analiz Et Butonuna Basılır (AI'ye İstek Gider)")
    
    G --> H{Markanın/İçeriğin Vukuatı Var Mı?}
    H -- Evet (Hayvan Deneyi/Toksik) --> I[🚨 RED_LIST Kritik Uyarı Kutusuyla İçerikler Sıralanır]
    H -- Hayır (Temiz Ürün) --> J[✅ İçerik Notu Gösterilir, Onay Verilir]
    
    I --> K[Sürekli Olarak Sağlıklı Alternatif Markalar Sunulur]
    J --> K
    
    K --> L[(Sistem, Bu Analizi Lokal 'Notlarım' Kısmına Kaydeder)]
    L --> M([İstenirse 'Asistan' Sekmesinde Ürünle İlgili Sorulara Devam Edilir])
```

## Adım Adım Kullanıcı Senaryosu
1. **Sisteme Giriş:** Kullanıcı uygulamayı ilk açtığında karşısına çıkan hoşgeldin arayüzünde çok hızlıca (database bağımlılığı olmadan yerel çalışacak şekilde) kendini tanıtır.
2. **Görsel Sağlama:** Cihazdan kamerayı açıp ürünü gösterir veya internetten bulduğu bir içeriğin ekran kaydı/fotoğrafını (Galeri aracılığıyla) yükler.
3. **Analiz Ayarları ve Tetikleme:** Beklentisine göre "Detaylı" ya da "Kısa Özet" düğmelerini seçip yapay zeka analizini tetikler.
4. **Yapay Zeka İşlemi & Raporlama:** Google Gemini Vision destekli analiz süreci saniyeler içerisinde tamamlanır. Yapay zeka markada bir hayvan testi veya çocuk işçi problemi bulursa kullanıcıyı anında uyarır ve zararlı maddelerin kısa bir listesini çıkarır.
5. **Asistan ve Arşivleme (Notebook):** Raporlanan bu sonuç tarayıcının yerel defterine eklenir (Daha sonra markette kontrol edebilmesi için). Ardından kullanıcı AI Chat Asistanına dönüp *"Peki bu ürünün yerine ne alabilirim?"* tarzında konuşmasına devam eder.