import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../hooks/useLanguage';

export interface LanguageSwitcherProps {
  className?: string;
  showText?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  className = '',
  showText = true,
}) => {
  const { language, setLanguage } = useLanguage();
  const { t } = useTranslation();

  const toggleLanguage = () => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  };

  const targetKey = language === 'ar' ? 'en' : 'ar';
  const targetLanguageLabel = t(`common:language.${targetKey}`);
  const targetBadge = t(`common:language.badge.${targetKey}`);

  return (
    <button
      onClick={toggleLanguage}
      type="button"
      className={`group relative inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-full 
        border border-outline-variant/30 hover:border-primary/50 
        bg-surface/80 dark:bg-glass-control hover:bg-glass-control-hover dark:hover:bg-glass-control-hover 
        text-on-surface-variant hover:text-primary dark:hover:text-primary-container 
        transition-all duration-300 shadow-xs hover:shadow-md hover:shadow-primary/10 active:scale-95 select-none ${className}`}
      title={t(`common:language.switchTo.${targetKey}`)}
      aria-label={t('common:language.toggle', { language: targetLanguageLabel })}
    >
      {/* Globe Icon with subtle rotation on hover */}
      <span className="material-symbols-outlined text-icon-md sm:text-icon-lg transition-transform duration-300 group-hover:rotate-12 text-primary dark:text-primary-container">
        language
      </span>

      {/* Target Language Indicator Tag */}
      {showText && (
        <span className="text-xs font-bold font-primary tracking-wide">
          {targetBadge}
        </span>
      )}

      {/* Subtle indicator dot */}
      <span className="w-1.5 h-1.5 rounded-full bg-success-accent animate-pulse" />
    </button>
  );
};

export default LanguageSwitcher;
