// ===== הגדרות האפליקציה =====
// משנים רק את מה שבתוך המירכאות.

window.APP_CONFIG = {
  SUPABASE_URL: "https://exyifpqxtgkdymjgwwok.supabase.co",
  SUPABASE_KEY: "sb_publishable_LsYnjdi09joKtj28KhbY_w_dB4z4ZQo",   // מפתח ציבורי, בטוח שיהיה גלוי

  // פרטי קשר שמופיעים לכולם בלשונית "מדריך"
  CONTACT_NAME: "איתן",
  CONTACT_PHONE: "058-5095860",
  CONTACT_EMAIL: "eitansol@ocean.org.il",
  LAB_SITE: "https://eitansal.wixsite.com/mysite",   // אתר המעבדה

  // דגימות פיזיות: false = מופיע רק בקישור לחוקרים (?researcher). true = מופיע לכולם
  SAMPLES_PUBLIC: false,

  // יופיע בהוראות מסירת הדגימה (רק במצב חוקרים)
  LAB_CONTACT: "לתיאום מסירה: איתן, 058-5095860 או eitansol@ocean.org.il",

  // קידומת לקוד הקטלוג
  CODE_PREFIX: "EIL-ALG"
};
