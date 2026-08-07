import { useEffect, useRef } from 'react';
import { Bold, Italic, Underline, List, Link as LinkIcon } from 'lucide-react';

// A minimal "compose an email" editor for people who don't know HTML: a
// contentEditable div + a small formatting toolbar built on
// document.execCommand, the same technique marketingguide.md documents for
// its block editor's text blocks. Storing/emitting innerHTML means the
// author never has to type a tag - bold/italic/bullets/links all come from
// buttons.
//
// Deliberately uncontrolled after mount: the DOM is only seeded from `value`
// once (or whenever `resetKey` changes, e.g. switching which template is
// being edited). Re-syncing innerHTML from React state on every keystroke is
// the classic contentEditable+React bug - it throws the caret to the end of
// the field after each character typed.
export default function RichTextEditor({ value, onChange, placeholder, mergeTags = [], resetKey }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = value || '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  function emitChange() {
    onChange(ref.current?.innerHTML || '');
  }

  function exec(command, arg) {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    emitChange();
  }

  function handleLink() {
    const url = window.prompt('Link URL (e.g. https://your-clinic.com/book)');
    if (url) exec('createLink', url);
  }

  function insertTag(tag) {
    ref.current?.focus();
    document.execCommand('insertText', false, tag);
    emitChange();
  }

  const toolbarButtons = [
    { label: 'Bold', icon: Bold, onClick: () => exec('bold') },
    { label: 'Italic', icon: Italic, onClick: () => exec('italic') },
    { label: 'Underline', icon: Underline, onClick: () => exec('underline') },
    { label: 'Bullet list', icon: List, onClick: () => exec('insertUnorderedList') },
    { label: 'Link', icon: LinkIcon, onClick: handleLink },
  ];

  return (
    <div>
      <div className="flex items-center gap-1 rounded-t-xl border border-b-0 border-champagne-300 bg-champagne-100/70 p-1.5">
        {toolbarButtons.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            title={label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
            className="rounded-lg p-1.5 text-ink-600 transition hover:bg-white hover:text-rosegold-700"
          >
            <Icon size={14} />
          </button>
        ))}
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        data-placeholder={placeholder}
        className="min-h-[130px] w-full rounded-b-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-rosegold-500 empty:before:pointer-events-none empty:before:text-ink-300 empty:before:content-[attr(data-placeholder)]"
      />
      {mergeTags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {mergeTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => insertTag(tag)}
              className="rounded-full border border-champagne-300 px-2.5 py-1 text-xs text-ink-600 transition hover:border-rosegold-400 hover:text-rosegold-700"
            >
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
