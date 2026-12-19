import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { THEMES } from './THEMES';
import { getChatBackground, setChatBackground, clearChatBackground, getChatBackgroundSettings, setChatBackgroundSettings } from '../utils/chatBackground';


// WCAG contrast helpers: pick black or white, whichever reads better on a fill
const channel = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex) => {
  let h = String(hex || '#000000').replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const readableOn = (hex) => {
  const L = luminance(hex);
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? '#000000' : '#ffffff';
};

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem('chatTheme');
    if (savedTheme) {
      try {
        const parsedTheme = JSON.parse(savedTheme);
        const existingTheme = THEMES.find(t => t.id === parsedTheme.id);
        return existingTheme || THEMES.find(t => t.id === 'discord-midnight') || THEMES[0];
      } catch {
        return THEMES.find(t => t.id === 'discord-midnight') || THEMES[0];
      }
    }
    return THEMES.find(t => t.id === 'discord-midnight') || THEMES[0];
  });

  const [chatBackground, setChatBackgroundState] = useState(() => getChatBackground());
  const [chatBackgroundSettings, setChatBackgroundSettingsState] = useState(() => getChatBackgroundSettings());

  const setChatBackgroundImage = useCallback(async (file) => {
    const saved = await setChatBackground(file);
    setChatBackgroundState(saved);
  }, []);

  const clearChatBackgroundImage = useCallback(() => {
    clearChatBackground();
    setChatBackgroundState(null);
  }, []);

  const updateChatBackgroundSettings = useCallback((patch) => {
    setChatBackgroundSettingsState(prev => {
      const next = { ...prev, ...patch };
      setChatBackgroundSettings(next);
      return next;
    });
  }, []);

  // Logout / expired session wipes the stored background; drop it from memory too.
  useEffect(() => {
    const onWiped = () => setChatBackgroundState(null);
    window.addEventListener('chat:wiped', onWiped);
    return () => window.removeEventListener('chat:wiped', onWiped);
  }, []);

  useEffect(() => {
    localStorage.setItem('chatTheme', JSON.stringify(theme));
    document.body.style.backgroundColor = theme.background;
    const r = document.documentElement.style;
    r.setProperty('--g-bg', theme.background);
    r.setProperty('--g-fg', theme.otherMessageText);
    const accent = theme.primary || theme.myMessageBubble;
    r.setProperty('--g-accent', accent);
    r.setProperty('--g-accent-fg', readableOn(accent));
    r.setProperty('--g-line', theme.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.09)');
    r.setProperty('--g-hi', theme.isLight ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.08)');
    r.setProperty('--g-shadow', theme.isLight ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.45)');
    r.setProperty('--glass-rim', theme.isLight ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.14)');
    r.setProperty('--glass-rim-soft', theme.isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.05)');
    document.body.style.color = theme.isLight ? '#000000' : '#ffffff';

    let metaThemeColor = document.querySelector("meta[name='theme-color']");
    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", theme.background);
    }
  }, [theme]);

  const themed = useMemo(
    () => ({ ...theme, onPrimary: readableOn(theme.primary || theme.myMessageBubble) }),
    [theme]
  );

  const value = useMemo(
    () => ({ theme: themed, setTheme, THEMES, chatBackground, setChatBackgroundImage, clearChatBackgroundImage, chatBackgroundSettings, updateChatBackgroundSettings }),
    [themed, chatBackground, setChatBackgroundImage, clearChatBackgroundImage, chatBackgroundSettings, updateChatBackgroundSettings]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  return useContext(ThemeContext);
};
