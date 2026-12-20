import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../Modal/Modal';
import { Input } from '../Input/Input';
import { Button } from '../Button/Button';
import { isSafeHref, sanitizeHtml } from '../../../lib/sanitizeHtml';

export interface RichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  dir?: 'rtl' | 'ltr' | 'auto';
  className?: string;
  disabled?: boolean;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = '',
  label,
  error,
  dir = 'auto',
  className = '',
  disabled = false,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const { t } = useTranslation();

  // Link Modal States
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [savedRange, setSavedRange] = useState<Range | null>(null);

  // Toolbar Labels Dictionary (Translated)
  const labels = {
    undo: t('common:editor.undo'),
    redo: t('common:editor.redo'),
    bold: t('common:editor.bold'),
    italic: t('common:editor.italic'),
    underline: t('common:editor.underline'),
    bulletList: t('common:editor.bulletList'),
    numberList: t('common:editor.numberList'),
    insertLink: t('common:editor.insertLink'),
    removeLink: t('common:editor.removeLink'),
    clearFormat: t('common:editor.clearFormat'),
    viewHtml: t('common:editor.viewHtml'),
    formatting: t('common:editor.formatting'),
  };

  // Keep track of active formatting states
  const [activeStyles, setActiveStyles] = useState({
    bold: false,
    italic: false,
    underline: false,
    insertUnorderedList: false,
    insertOrderedList: false,
  });

  // Sync value from prop only if it is different from editor's current innerHTML
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = sanitizeHtml(value);
    }
  }, [value]);

  const handleInput = () => {
    if (editorRef.current) {
      const currentHtml = editorRef.current.innerHTML;
      onChange(currentHtml);
    }
  };

  const executeCommand = (command: string, value: string | undefined = undefined) => {
    if (isHtmlMode) return;
    
    // Focus back on editor before executing command
    editorRef.current?.focus();
    
    document.execCommand(command, false, value);
    
    // Trigger change
    handleInput();
    
    // Update active toolbar states
    updateToolbarStates();
  };

  const updateToolbarStates = () => {
    setActiveStyles({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      insertUnorderedList: document.queryCommandState('insertUnorderedList'),
      insertOrderedList: document.queryCommandState('insertOrderedList'),
    });
  };

  const handleHtmlChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
  };

  const toggleHtmlMode = () => {
    if (isHtmlMode) {
      // Sync back raw HTML to contenteditable div
      if (editorRef.current) {
        editorRef.current.innerHTML = sanitizeHtml(value);
      }
    }
    setIsHtmlMode(!isHtmlMode);
  };

  /** Pasted rich text is sanitized to the CMS allowlist before it reaches the editor. */
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData.getData('text/html');
    e.preventDefault();
    if (html) {
      document.execCommand('insertHTML', false, sanitizeHtml(html));
    } else {
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    }
    handleInput();
  };

  const openLinkModal = () => {
    if (isHtmlMode) return;

    // Save Selection Range
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      setSavedRange(selection.getRangeAt(0));
      setLinkText(selection.toString());
    } else {
      setSavedRange(null);
      setLinkText('');
    }
    setLinkUrl('');
    setLinkError(null);
    setIsLinkModalOpen(true);
  };

  const handleInsertLink = () => {
    const url = linkUrl.trim();
    if (!url) return;
    // Same rule the backend sanitizer applies: anything else would be stripped on save.
    if (!isSafeHref(url)) {
      setLinkError(t('common:editor.linkUrlInvalid'));
      return;
    }
    setLinkError(null);
    setIsLinkModalOpen(false);

    // Focus and Restore Range
    editorRef.current?.focus();
    const selection = window.getSelection();
    if (selection && savedRange) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }

    // The anchor is built with DOM APIs, so the URL and text can never inject markup.
    const anchor = document.createElement('a');
    anchor.setAttribute('href', url);
    anchor.textContent = linkText || url;
    document.execCommand('insertHTML', false, sanitizeHtml(anchor.outerHTML));

    // Trigger input sync
    handleInput();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInsertLink();
    }
  };

  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`}>
      {label && (
        <label className="text-sm font-bold text-on-surface">
          {label}
        </label>
      )}

      <div className={`border rounded-xl bg-surface overflow-hidden flex flex-col transition-all duration-200 ${
        error 
          ? 'border-error ring-2 ring-error/10' 
          : 'border-outline-variant/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20'
      }`}>
        
        {/* Editor Toolbar */}
        <div className={`bg-surface-container-low border-b border-outline-variant/20 px-3 py-2 flex flex-wrap gap-1 items-center select-none ${
          disabled ? 'pointer-events-none opacity-40 dark:bg-muted-surface-faint' : ''
        }`}>
          
          {/* Undo/Redo */}
          <button
            type="button"
            onClick={() => executeCommand('undo')}
            disabled={disabled || isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer"
            title={labels.undo}
          >
            <span className="material-symbols-outlined text-icon-md">undo</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('redo')}
            disabled={disabled || isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer"
            title={labels.redo}
          >
            <span className="material-symbols-outlined text-icon-md">redo</span>
          </button>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Heading Dropdown */}
          <select
            onChange={(e) => executeCommand('formatBlock', e.target.value)}
            disabled={disabled || isHtmlMode}
            className="h-8 px-2 text-xs font-bold rounded-lg border border-outline-variant/20 bg-surface text-on-surface-variant outline-hidden focus:border-primary disabled:opacity-40 cursor-pointer"
            defaultValue="<p>"
            title={labels.formatting}
          >
            <option value="<p>">{t('common:editor.paragraph')}</option>
            <option value="<h2>">{t('common:editor.heading2')}</option>
            <option value="<h3>">{t('common:editor.heading3')}</option>
          </select>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Bold, Italic, Underline, Strike */}
          <button
            type="button"
            onClick={() => executeCommand('bold')}
            disabled={disabled || isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.bold 
                ? 'bg-primary/10 text-primary font-bold' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.bold}
          >
            <span className="material-symbols-outlined text-icon-md font-bold">format_bold</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('italic')}
            disabled={disabled || isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.italic 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.italic}
          >
            <span className="material-symbols-outlined text-icon-md">format_italic</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('underline')}
            disabled={disabled || isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.underline 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.underline}
          >
            <span className="material-symbols-outlined text-icon-md">format_underlined</span>
          </button>
          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* List items */}
          <button
            type="button"
            onClick={() => executeCommand('insertUnorderedList')}
            disabled={disabled || isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.insertUnorderedList 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.bulletList}
          >
            <span className="material-symbols-outlined text-icon-md">format_list_bulleted</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('insertOrderedList')}
            disabled={disabled || isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.insertOrderedList 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.numberList}
          >
            <span className="material-symbols-outlined text-icon-md">format_list_numbered</span>
          </button>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Links */}
          <button
            type="button"
            onClick={openLinkModal}
            disabled={disabled || isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
            title={labels.insertLink}
          >
            <span className="material-symbols-outlined text-icon-md">link</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('unlink')}
            disabled={disabled || isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
            title={labels.removeLink}
          >
            <span className="material-symbols-outlined text-icon-md">link_off</span>
          </button>

          {/* Clear Formatting */}
          <button
            type="button"
            onClick={() => executeCommand('removeFormat')}
            disabled={disabled || isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
            title={labels.clearFormat}
          >
            <span className="material-symbols-outlined text-icon-md">format_clear</span>
          </button>

          <div className="flex-1"></div>

          {/* Toggle HTML view */}
          <button
            type="button"
            onClick={toggleHtmlMode}
            disabled={disabled}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              isHtmlMode 
                ? 'bg-primary/15 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
            title={labels.viewHtml}
          >
            <span className="material-symbols-outlined text-icon-md">code</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="relative w-full bg-surface-container-lowest">
          {isHtmlMode ? (
            <textarea
              value={value}
              onChange={handleHtmlChange}
              disabled={disabled}
              className="w-full min-h-[220px] p-4 outline-hidden bg-code-surface text-on-code-surface font-mono text-xs leading-relaxed border-0"
              style={{ direction: 'ltr' }}
              placeholder={t('common:editor.rawHtmlPlaceholder')}
            />
          ) : (
            <div
              ref={editorRef}
              contentEditable={!disabled}
              onInput={handleInput}
              onPaste={handlePaste}
              onKeyUp={updateToolbarStates}
              onMouseUp={updateToolbarStates}
              dir={dir}
              className={`w-full min-h-[220px] p-4 outline-hidden text-on-surface text-sm leading-relaxed prose prose-sm max-w-none focus:prose-headings:text-primary dark:prose-invert overflow-y-auto ${
                disabled ? 'bg-wash-surface-faint dark:bg-wash-surface-faint cursor-not-allowed opacity-80' : ''
              }`}
              style={{
                direction: dir === 'auto' ? undefined : dir,
              }}
            />
          )}

          {/* Placeholder Overlay — physical on purpose: follows the editor's own `dir` prop (default 'auto' = left), not the page direction */}
          {!isHtmlMode && !value && placeholder && (
            <div 
              className={`absolute top-4 pointer-events-none text-xs font-bold text-on-surface-variant/40 ${
                dir === 'rtl' ? 'right-4 text-right' : 'left-4 text-left'
              }`}
            >
              {placeholder}
            </div>
          )}
        </div>
      </div>

      {error && (
        <span className="text-xs text-error font-medium">
          {error}
        </span>
      )}

      {/* Insert Link Premium Modal */}
      <Modal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        title={labels.insertLink}
        className="max-w-sm"
      >
        <div onKeyDown={handleKeyDown} className="flex flex-col gap-5 text-start">
          <Input
            label={t('common:editor.linkUrl')}
            type="text"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              setLinkError(null);
            }}
            error={linkError ?? undefined}
            placeholder="https://example.com"
            required
            className="py-2.5 text-sm"
            autoFocus
          />
          <Input
            label={t('common:editor.linkText')}
            type="text"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder={t('common:editor.linkTextPlaceholder')}
            className="py-2.5 text-sm"
          />
          
          <div className="flex justify-end gap-3 pt-3 border-t border-outline-variant/10">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsLinkModalOpen(false)}
              className="px-5 py-2.5 rounded-xl font-bold text-sm"
            >
              {t('common:editor.cancel')}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleInsertLink}
              className="px-5 py-2.5 rounded-xl font-bold text-sm text-white"
            >
              {t('common:editor.insert')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
