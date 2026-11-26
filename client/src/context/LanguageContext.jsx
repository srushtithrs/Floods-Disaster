import { createContext, useContext, useState } from "react";

const TRANSLATIONS = {
  en: {
    brandTag: "Smart Disaster Relief",
    navHome: "Home",
    navSos: "SOS",
    navMap: "Live Map",
    navVolunteer: "Volunteer",
    navDonate: "Donate",
    navResources: "Resources",
    navMessages: "Messages",
    navAdmin: "Admin",
    navDashboard: "Dashboard",
    navLogin: "Login",
    heroTitle: "Together We Respond. Together We Recover.",
    heroSubtitle:
      "Centralized emergency SOS dispatch, live disaster heatmaps, AI triage prioritization, verified volunteers, and transparent relief logistics.",
    sosButton: "SEND EMERGENCY SOS",
    viewMap: "Open Disaster Map",
    becomeVolunteer: "Join as Volunteer",
    activeAlerts: "Active Disaster Alerts",
    howItWorks: "How ResQLink Works",
    offlineNotice: "Offline mode active — SOS reports are saved locally and will auto-sync when online."
  },
  kn: {
    brandTag: "ಸ್ಮಾರ್ಟ್ ವಿಪತ್ತು ಪರಿಹಾರ",
    navHome: "ಮುಖಪುಟ",
    navSos: "ತುರ್ತು SOS",
    navMap: "ಲೈವ್ ನಕ್ಷೆ",
    navVolunteer: "ಸ್ವಯಂಸೇವಕರು",
    navDonate: "ದೇಣಿಗೆ",
    navResources: "ಸಂಪನ್ಮೂಲಗಳು",
    navMessages: "ಸಂದೇಶಗಳು",
    navAdmin: "ನಿರ್ವಹಣೆ",
    navDashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    navLogin: "ಲಾಗಿನ್",
    heroTitle: "ಒಟ್ಟಾಗಿ ಸ್ಪಂದಿಸೋಣ. ಒಟ್ಟಾಗಿ ಚೇತರಿಸಿಕೊಳ್ಳೋಣ.",
    heroSubtitle:
      "ತುರ್ತು SOS ವಿನಂತಿ, ಲೈವ್ ವಿಪತ್ತು ನಕ್ಷೆ, AI ತುರ್ತು ವಿಶ್ಲೇಷಣೆ, ಸ್ವಯಂಸೇವಕರ ಸಮನ್ವಯ ಮತ್ತು ಪಾರದರ್ಶಕ ಪರಿಹಾರ ವಿತರಣೆ.",
    sosButton: "ತುರ್ತು SOS ಕಳುಹಿಸಿ",
    viewMap: "ವಿಪತ್ತು ನಕ್ಷೆ ತೆರೆಯಿರಿ",
    becomeVolunteer: "ಸ್ವಯಂಸೇವಕರಾಗಿ ಸೇರಿ",
    activeAlerts: "ಸಕ್ರಿಯ ವಿಪತ್ತು ಎಚ್ಚರಿಕೆಗಳು",
    howItWorks: "ResQLink ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ",
    offlineNotice: "ಆಫ್‌ಲೈನ್ ಮೋಡ್ — SOS ವಿನಂತಿಗಳು ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಲ್ಪಟ್ಟಿವೆ."
  },
  hi: {
    brandTag: "स्मार्ट आपदा राहत प्रणाली",
    navHome: "होम",
    navSos: "आपातकालीन SOS",
    navMap: "लाइव मैप",
    navVolunteer: "स्वयंसेवक",
    navDonate: "दान करें",
    navResources: "संसाधन",
    navMessages: "संदेश",
    navAdmin: "एडमिन",
    navDashboard: "डैशबोर्ड",
    navLogin: "लॉगिन",
    heroTitle: "साथ मिलकर प्रतिक्रिया। साथ मिलकर पुनर्निर्माण।",
    heroSubtitle:
      "केंद्रीकृत आपातकालीन SOS, लाइव आपदा मानचित्र, AI प्राथमिकता विश्लेषण, सत्यापित स्वयंसेवक और पारदर्शी राहत वितरण।",
    sosButton: "आपातकालीन SOS भेजें",
    viewMap: "आपदा मैप खोलें",
    becomeVolunteer: "स्वयंसेवक बनें",
    activeAlerts: "सक्रिय आपदा अलर्ट",
    howItWorks: "ResQLink कैसे काम करता है",
    offlineNotice: "ऑफ़लाइन मोड सक्रिय — SOS अनुरोध सहेजे गए हैं और ऑनलाइन होने पर सिंक होंगे।"
  }
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem("resqlink_lang") || "en");

  const changeLanguage = (nextLang) => {
    setLang(nextLang);
    localStorage.setItem("resqlink_lang", nextLang);
  };

  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
