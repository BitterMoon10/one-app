import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { getTheme, setTheme, subscribeTheme, type Theme } from '../../utils/theme';

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: 'pirate', label: '盗版' },
  { value: 'cyber', label: '赛博' },
  { value: 'interactive', label: '交互' },
];

const ThemeSwitcher = () => {
  const [theme, setCurrentTheme] = useState<Theme>(getTheme);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => subscribeTheme(setCurrentTheme), []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
      }
    };
    const closeMenu = () => {
      if (menuRef.current?.contains(document.activeElement)) {
        buttonRef.current?.focus({ preventScroll: true });
      }
      setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    menuRef.current
      ?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
      ?.focus({ preventScroll: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
    };
  }, [open]);

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const currentIndex = THEME_OPTIONS.findIndex((option) => option.value === theme);
    setActiveIndex(Math.max(0, currentIndex));
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      setMenuPosition({
        top: rect.bottom + 4,
        right: window.innerWidth - rect.right,
      });
    }
    setOpen(true);
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') {
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
      return;
    }

    let nextIndex: number;
    switch (event.key) {
      case 'ArrowUp':
        nextIndex = (activeIndex - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length;
        break;
      case 'ArrowDown':
        nextIndex = (activeIndex + 1) % THEME_OPTIONS.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = THEME_OPTIONS.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setActiveIndex(nextIndex);
    itemRefs.current[nextIndex]?.focus({ preventScroll: true });
  };

  const chooseTheme = (nextTheme: Theme) => {
    setTheme(nextTheme);
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleMenu}
        title="一键换装"
        aria-haspopup="menu"
        aria-expanded={open}
        className="theme-toggle flex h-9 items-center rounded-sm border border-[#2c3a55] bg-[#0d1117] px-3 text-sm font-bold text-[#ffd75e] hover:border-[#ffd75e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd75e]"
      >
        一键换装
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="选择主题"
            onKeyDown={handleMenuKeyDown}
            className="fixed z-[100] min-w-28 rounded-sm border border-[#2c3a55] bg-[#0d1117] p-1 text-sm text-white shadow-xl"
            style={{ top: menuPosition.top, right: menuPosition.right }}
          >
            {THEME_OPTIONS.map((option, index) => (
              <button
                key={option.value}
                ref={(element) => {
                  itemRefs.current[index] = element;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={theme === option.value}
                tabIndex={index === activeIndex ? 0 : -1}
                onFocus={() => setActiveIndex(index)}
                onClick={() => chooseTheme(option.value)}
                className={`flex w-full items-center rounded-sm px-3 py-2 text-left hover:bg-[#2c3a55] hover:text-[#ffd75e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ffd75e] ${
                  theme === option.value ? 'text-[#ffd75e]' : ''
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
};

export default ThemeSwitcher;
