// ===== Firebase config (PSB Education in MP प्रोजेक्ट) =====
// index.html में Firebase compat scripts पहले से लोड हैं, इसलिए यहाँ import/export नहीं चाहिए।
const firebaseConfig = {
  apiKey: "AIzaSyDiiwC2f_1_69wTKDfXSNRkAcp4_ldZGYo",
  authDomain: "psb-education-in-mp.firebaseapp.com",
  databaseURL: "https://psb-education-in-mp-default-rtdb.firebaseio.com",
  projectId: "psb-education-in-mp",
  storageBucket: "psb-education-in-mp.firebasestorage.app",
  messagingSenderId: "300532993680",
  appId: "1:300532993680:web:5be4ae53f09aab40c55215",
  measurementId: "G-Z6M2HTHY1X"
};
window.FB_OK = !firebaseConfig.apiKey.startsWith("YOUR_");
if (window.FB_OK) firebase.initializeApp(firebaseConfig);
