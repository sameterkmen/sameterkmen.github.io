/**
 * ============================================================================
 * SAMET ERKMEN — KİŞİSEL BİLGİ VE GİZLİLİK AYARLARI (PROFILE CONFIG)
 * ============================================================================
 * Bu dosya, GitHub Pages'e yüklemeden önce yalnızca kendi bilgisayarınızda
 * doldurmanız için tüm iletişim ve hassas bilgileri tek bir yerde toplar.
 *
 * NASIL KULLANILIR:
 * 1) Tırnak içindeki "" alanlara kendi bilgilerinizi yazın.
 * 2) Boş bırakılan ("") alanlar sitede OTOMATİK OLARAK GİZLENİR (bozuk link veya
 *    boş kutu görünmez).
 * 3) CV PDF veya profil fotoğrafı eklemek isterseniz dosyayı
 *    `site/assets/private/` klasörüne koyup yolunu aşağıya yazın.
 *    Örnek: "./assets/private/Samet-Erkmen-CV.pdf"
 * ============================================================================
 */
window.PROFILE_CONFIG = {
  // İletişim Bilgileri (Boş bırakılanlar otomatik gizlenir)
  // İpucu (Bot Koruması): İsterseniz e-postanızı "email" yerine aşağıdaki
  // emailUser + emailDomain alanlarına bölerek de yazabilirsiniz.
  email: "samet.erkmen.0@gmail.com",            // Örn: "samet.erkmen@ornek.com"
  emailUser: "",        // Opsiyonel bot korumalı e-posta (@ öncesi), örn: "samet.erkmen"
  emailDomain: "",      // Opsiyonel bot korumalı e-posta (@ sonrası), örn: "ornek.com"
  phone: "",            // Örn: "+90 5XX XXX XX XX"
  location: {
    tr: "ANKARA/TÜRKİYE",             // Örn: "İstanbul, Türkiye"
    en: "ANKARA/TÜRKİYE"              // Örn: "Istanbul, Turkey"
  },

  // Sosyal & Profesyonel Bağlantılar (Tam URL yazın)
  linkedin: "https://www.linkedin.com/in/sameterkmen/",         // Örn: "https://www.linkedin.com/in/kullanici-adi"
  github: "",           // Örn: "https://github.com/kullanici-adi"
  website: "",          // Opsiyonel ek portföy / GrabCAD / Behance bağlantısı

  // CV PDF ve Profil Fotoğrafı (Dosyayı site/assets/private/ içine koyun)
  // DİKKAT: Windows'taki C:\... tam yolunu YAZMAYIN!
  // Sadece dosya adını (örn. "test.png") veya "./assets/private/test.png" yazın.
  cvPdfPath: "",        // Örn: "./assets/private/Samet-Erkmen-CV.pdf" veya "Samet-Erkmen-CV.pdf"
  profilePhotoPath: "./assets/private/pp1.jpg", // Örn: "./assets/private/test.png" veya "test.png"

  // İş Arama Durumu Rozeti (İstemiyorsanız show: false yapabilirsiniz)
  availability: {
    show: true,
    tr: "Mekanik Tasarım & Ar-Ge Pozisyonlarına Açık",
    en: "Open to Mechanical Design & R&D Roles"
  },

  // İsteğe Bağlı: İş Deneyimi kartlarında firma adı göstermek isterseniz doldurun.
  // Boş bırakılırsa yalnızca unvan, tarih ve sorumluluklar gösterilir.
  workCompanies: {
    sevkiyat: "",       // Sevkiyat Şefi [2022 - Halen] firma adı
    lazerPlazma: "",    // Lazer ve Plazma Kesim Deneyimi [2022 - Halen] firma adı
    kaliteKontrol: ""   // Kalite Kontrol Deneyimi [2022] firma adı
  }
};
