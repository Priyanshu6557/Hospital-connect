import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { translations } from '../i18n/translations';

const LangContext = createContext(null);
const LANG_KEY = 'hc_lang';

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next) => {
    const normalized = next === 'hi' ? 'hi' : 'en';
    setLangState(normalized);
    try {
      localStorage.setItem(LANG_KEY, normalized);
    } catch {
      // ignore
    }
  }, []);

  const t = translations[lang] || translations.en;

  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}
