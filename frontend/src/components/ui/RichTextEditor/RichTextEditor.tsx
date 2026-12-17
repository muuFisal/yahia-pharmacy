import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../Modal/Modal';
import { Input } from '../Input/Input';
import { Button } from '../Button/Button';
import { EDITOR_TEXT_COLORS } from '../../../theme/tokens';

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
  const [savedRange, setSavedRange] = useState<Range | null>(null);

  // Toolbar Labels Dictionary (Translated)
  const labels = {
    undo: t('common:editor.undo'),
    redo: t('common:editor.redo'),
    bold: t('common:editor.bold'),
    italic: t('common:editor.italic'),
    underline: t('common:editor.underline'),
    strikeThrough: t('common:editor.strikeThrough'),
    justifyLeft: t('common:editor.justifyLeft'),
    justifyCenter: t('common:editor.justifyCenter'),
    justifyRight: t('common:editor.justifyRight'),
    justifyFull: t('common:editor.justifyFull'),
    foreColor: t('common:editor.foreColor'),
    bgColor: t('common:editor.bgColor'),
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
    strikeThrough: false,
    justifyLeft: false,
    justifyCenter: false,
    justifyRight: false,
    justifyFull: false,
    insertUnorderedList: false,
    insertOrderedList: false,
  });

  // Sync value from prop only if it is different from editor's current innerHTML
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      // TODO(phase-3): sanitize with DOMPurify before rendering CMS HTML
      editorRef.current.innerHTML = value;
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
      strikeThrough: document.queryCommandState('strikeThrough'),
      justifyLeft: document.queryCommandState('justifyLeft'),
      justifyCenter: document.queryCommandState('justifyCenter'),
      justifyRight: document.queryCommandState('justifyRight'),
      justifyFull: document.queryCommandState('justifyFull'),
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
        // TODO(phase-3): sanitize with DOMPurify before rendering CMS HTML
        editorRef.current.innerHTML = value;
      }
    }
    setIsHtmlMode(!isHtmlMode);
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
    setIsLinkModalOpen(true);
  };

  const handleInsertLink = () => {
    setIsLinkModalOpen(false);
    if (!linkUrl) return;

    // Focus and Restore Range
    editorRef.current?.focus();
    const selection = window.getSelection();
    if (selection && savedRange) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }

    // Insert Link using HTML template or createLink command
    if (linkText) {
      const linkHtml = `<a href="${linkUrl}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline font-semibold">${linkText}</a>`;
      document.execCommand('insertHTML', false, linkHtml);
    } else {
      document.execCommand('createLink', false, linkUrl);
    }

    // Trigger input sync
    handleInput();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInsertLink();
    }
  };

  // Preset Colors for Palette
  const colors = EDITOR_TEXT_COLORS;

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
            disabled={isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer"
            title={labels.undo}
          >
            <span className="material-symbols-outlined text-icon-md">undo</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('redo')}
            disabled={isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer"
            title={labels.redo}
          >
            <span className="material-symbols-outlined text-icon-md">redo</span>
          </button>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Heading Dropdown */}
          <select
            onChange={(e) => executeCommand('formatBlock', e.target.value)}
            disabled={isHtmlMode}
            className="h-8 px-2 text-xs font-bold rounded-lg border border-outline-variant/20 bg-surface text-on-surface-variant outline-none focus:border-primary disabled:opacity-40 cursor-pointer"
            defaultValue="<div>"
            title={labels.formatting}
          >
            <option value="<p>">{t('common:editor.paragraph')}</option>
            <option value="<h1>">{t('common:editor.heading1')}</option>
            <option value="<h2>">{t('common:editor.heading2')}</option>
            <option value="<h3>">{t('common:editor.heading3')}</option>
            <option value="<pre>">{t('common:editor.codeBlock')}</option>
          </select>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Bold, Italic, Underline, Strike */}
          <button
            type="button"
            onClick={() => executeCommand('bold')}
            disabled={isHtmlMode}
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
            disabled={isHtmlMode}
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
            disabled={isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.underline 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.underline}
          >
            <span className="material-symbols-outlined text-icon-md">format_underlined</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('strikeThrough')}
            disabled={isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.strikeThrough 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.strikeThrough}
          >
            <span className="material-symbols-outlined text-icon-md">strikethrough_s</span>
          </button>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Alignments */}
          <button
            type="button"
            onClick={() => executeCommand('justifyLeft')}
            disabled={isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.justifyLeft 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.justifyLeft}
          >
            <span className="material-symbols-outlined text-icon-md">format_align_left</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('justifyCenter')}
            disabled={isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.justifyCenter 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.justifyCenter}
          >
            <span className="material-symbols-outlined text-icon-md">format_align_center</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('justifyRight')}
            disabled={isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.justifyRight 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.justifyRight}
          >
            <span className="material-symbols-outlined text-icon-md">format_align_right</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('justifyFull')}
            disabled={isHtmlMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
              activeStyles.justifyFull 
                ? 'bg-primary/10 text-primary' 
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            } disabled:opacity-40`}
            title={labels.justifyFull}
          >
            <span className="material-symbols-outlined text-icon-md">format_align_justify</span>
          </button>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* Color pickers */}
          <div className="relative group/color flex items-center">
            <button
              type="button"
              disabled={isHtmlMode}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
              title={labels.foreColor}
            >
              <span className="material-symbols-outlined text-icon-md">format_color_text</span>
            </button>
            {/* physical on purpose: same side in ar/en: palette anchored to the left edge of its button */}
            <div className="hidden group-focus-within/color:flex group-hover/color:flex absolute top-full left-0 z-35 bg-surface border border-outline-variant/20 p-2 rounded-xl shadow-lg grid grid-cols-4 gap-1 mt-1 transition-all">
              {colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => executeCommand('foreColor', c)}
                  className="w-5 h-5 rounded-full border border-outline-variant/10 cursor-pointer hover:scale-110 active:scale-95 transition-all"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="relative group/bg flex items-center">
            <button
              type="button"
              disabled={isHtmlMode}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
              title={labels.bgColor}
            >
              <span className="material-symbols-outlined text-icon-md">format_color_fill</span>
            </button>
            {/* physical on purpose: same side in ar/en: palette anchored to the left edge of its button */}
            <div className="hidden group-focus-within/bg:flex group-hover/bg:flex absolute top-full left-0 z-35 bg-surface border border-outline-variant/20 p-2 rounded-xl shadow-lg grid grid-cols-4 gap-1 mt-1 transition-all">
              {colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => executeCommand('hiliteColor', c)}
                  className="w-5 h-5 rounded-full border border-outline-variant/10 cursor-pointer hover:scale-110 active:scale-95 transition-all"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="w-[1px] h-5 bg-outline-variant/30 mx-1"></div>

          {/* List items */}
          <button
            type="button"
            onClick={() => executeCommand('insertUnorderedList')}
            disabled={isHtmlMode}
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
            disabled={isHtmlMode}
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
            disabled={isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
            title={labels.insertLink}
          >
            <span className="material-symbols-outlined text-icon-md">link</span>
          </button>
          <button
            type="button"
            onClick={() => executeCommand('unlink')}
            disabled={isHtmlMode}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40 transition-all cursor-pointer"
            title={labels.removeLink}
          >
            <span className="material-symbols-outlined text-icon-md">link_off</span>
          </button>

          {/* Clear Formatting */}
          <button
            type="button"
            onClick={() => executeCommand('removeFormat')}
            disabled={isHtmlMode}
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
              className="w-full min-h-[220px] p-4 outline-none bg-code-surface text-on-code-surface font-mono text-xs leading-relaxed border-0"
              style={{ direction: 'ltr' }}
              placeholder={t('common:editor.rawHtmlPlaceholder')}
            />
          ) : (
            <div
              ref={editorRef}
              contentEditable={!disabled}
              onInput={handleInput}
              onKeyUp={updateToolbarStates}
              onMouseUp={updateToolbarStates}
              dir={dir}
              className={`w-full min-h-[220px] p-4 outline-none text-on-surface text-sm leading-relaxed prose prose-sm max-w-none focus:prose-headings:text-primary dark:prose-invert overflow-y-auto ${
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
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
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
