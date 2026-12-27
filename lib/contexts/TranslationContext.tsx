'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Language } from '@/lib/i18n/config';
import { languages } from '@/lib/i18n/config';
import {
  getLocalStorageItem,
  setLocalStorageItem,
} from '@/lib/utils/localStorage';
import {
  LANGUAGE_STORAGE_KEY,
  LEGACY_LANGUAGE_STORAGE_KEY,
  LANGUAGE_COOKIE_KEY,
  LEGACY_LANGUAGE_COOKIE_KEY,
  setLanguageCookie,
  isSupportedLanguage,
} from '@/lib/i18n/language-cookie';

interface TranslationContextType {
  currentLanguage: Language;
  setLanguage: (lang: Language) => void;
}

const TranslationContext = createContext<TranslationContextType>({
  currentLanguage: 'fr',
  setLanguage: () => {},
});

function readStoredLanguage(): Language | null {
  const current = getLocalStorageItem(LANGUAGE_STORAGE_KEY);
  if (isSupportedLanguage(current ?? undefined)) {
    return current;
  }

  // Fall back to the language cookie (set by middleware from Accept-Language)
  // when nothing is stored locally yet.
  const cookieLanguage = readLanguageCookie();
  if (cookieLanguage) return cookieLanguage;

  const legacy = getLocalStorageItem(LEGACY_LANGUAGE_STORAGE_KEY);
  if (isSupportedLanguage(legacy ?? undefined)) {
    setLocalStorageItem(LANGUAGE_STORAGE_KEY, legacy as string);
    return legacy;
  }

  return null;
}

function readLanguageCookie(): Language | null {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  for (const key of [LANGUAGE_COOKIE_KEY, LEGACY_LANGUAGE_COOKIE_KEY]) {
    const match = cookies.find(c => c.startsWith(`${key}=`));
    const value = match?.slice(key.length + 1);
    if (isSupportedLanguage(value)) return value;
  }
  return null;
}

export function TranslationProvider({
  children,
  initialLanguage = 'fr',
}: {
  children: React.ReactNode;
  initialLanguage?: Language;
}) {
  const [currentLanguage, setCurrentLanguage] =
    useState<Language>(initialLanguage);

  // Keep <html lang> in sync, since the server now always renders the default.
  useEffect(() => {
    document.documentElement.lang = currentLanguage;
  }, [currentLanguage]);

  useEffect(() => {
    const savedLanguage = readStoredLanguage();

    if (savedLanguage && languages.some(lang => lang.code === savedLanguage)) {
      setCurrentLanguage(savedLanguage);
      setLanguageCookie(savedLanguage);
      return;
    }

    setLocalStorageItem(LANGUAGE_STORAGE_KEY, initialLanguage);
    setLanguageCookie(initialLanguage);
  }, [initialLanguage]);

  const setLanguage = (lang: Language) => {
    setCurrentLanguage(lang);
    setLocalStorageItem(LANGUAGE_STORAGE_KEY, lang);
    setLanguageCookie(lang);
  };

  return (
    <TranslationContext.Provider value={{ currentLanguage, setLanguage }}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);

  if (context === undefined) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }

  return context;
}
