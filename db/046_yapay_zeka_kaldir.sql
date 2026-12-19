-- Teknik asistanın Gemini / Groq bağlantısı kaldırıldı: kayıtlı anahtar ve ayarlar silinir.
DELETE FROM sistem_gizli WHERE anahtar LIKE 'gemini\_%' OR anahtar LIKE 'groq\_%';
