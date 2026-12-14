export type Theme = 'pirate' | 'cyber' | 'interactive';

const THEME_KEY = 'zql-theme';

export const getTheme = (): Theme => {
  const theme = document.documentElement.dataset.theme;
  return theme === 'cyber' || theme === 'interactive' ? theme : 'pirate';
};

export const setTheme = (theme: Theme) => {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* localStorage 不可用时仅本次会话生效 */
  }
};

export const subscribeTheme = (listener: (theme: Theme) => void) => {
  const observer = new MutationObserver(() => listener(getTheme()));
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
};
