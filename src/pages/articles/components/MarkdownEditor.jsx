import { useRef, useState } from 'react';
import { Bold, Code, Heading2, Heading3, Heading4, Highlighter, ImagePlus, Italic, Link2, List, ListChecks, ListOrdered, Minus, Quote, Redo2, SquareCode, Strikethrough, Table, Underline, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { IconButton, SegmentedControl, Spinner } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { cn } from '@/utils/cn';
import { measure } from '../articleUtils';
import Markdown from './Markdown';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

/* ---- text transforms on the textarea selection: (value, start, end) → { value, start, end } ---- */

/** Wrap the selection in markers; when it's already wrapped, unwrap it (toggle). */
const wrap = (before, after = before, placeholder = 'text') => (v, s, e) => {
  const sel = v.slice(s, e);
  if (sel.startsWith(before) && sel.endsWith(after) && sel.length >= before.length + after.length) {
    const inner = sel.slice(before.length, sel.length - after.length);
    return { value: v.slice(0, s) + inner + v.slice(e), start: s, end: s + inner.length };
  }
  if (v.slice(s - before.length, s) === before && v.slice(e, e + after.length) === after) {
    return { value: v.slice(0, s - before.length) + sel + v.slice(e + after.length), start: s - before.length, end: e - before.length };
  }
  const text = sel || placeholder;
  return { value: v.slice(0, s) + before + text + after + v.slice(e), start: s + before.length, end: s + before.length + text.length };
};

const LINE_PREFIX = /^(#{1,6}\s|[-*]\s\[[ xX]\]\s|[-*]\s|\d+\.\s|>\s)/;

/** Prefix every selected line ("## ", "- ", "> ", numbered); removes it when every line already has it. */
const prefixLines = (prefix) => (v, s, e) => {
  const lineStart = v.lastIndexOf('\n', s - 1) + 1;
  const lineEnd = v.indexOf('\n', e) === -1 ? v.length : v.indexOf('\n', e);
  const lines = v.slice(lineStart, lineEnd).split('\n');
  const pre = (i) => (typeof prefix === 'function' ? prefix(i) : prefix);
  const isOn = lines.every((l, i) => (typeof prefix === 'function' ? /^\d+\.\s/.test(l) : l.startsWith(pre(i))));
  const next = lines.map((l, i) => (isOn ? '' : pre(i)) + l.replace(LINE_PREFIX, '')).join('\n');
  return { value: v.slice(0, lineStart) + next + v.slice(lineEnd), start: lineStart, end: lineStart + next.length };
};

const link = (v, s, e) => {
  const text = v.slice(s, e) || 'link text';
  const insert = `[${text}](https://)`;
  const urlAt = s + text.length + 3;
  return { value: v.slice(0, s) + insert + v.slice(e), start: urlAt, end: urlAt + 'https://'.length };
};

/** Put a block on its own lines and select `select` inside it. */
const insertBlock = (block, select) => (v, s, e) => {
  const pre = v.slice(0, s).replace(/\s*$/, '');
  const head = `${pre ? `${pre}\n\n` : ''}`;
  const text = `${head}${block}\n\n`;
  const at = select ? head.length + block.indexOf(select) : text.length;
  return { value: text + v.slice(e).replace(/^\s*/, ''), start: at, end: select ? at + select.length : at };
};

const codeBlock = (v, s, e) => {
  const sel = v.slice(s, e);
  return insertBlock(`\`\`\`\n${sel || 'code'}\n\`\`\``, sel || 'code')(v, s, e);
};

const TABLE = '| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Cell | Cell | Cell |\n| Cell | Cell | Cell |';

const TOOLS = [
  { key: 'h2', icon: Heading2, label: 'Heading', run: prefixLines('## ') },
  { key: 'h3', icon: Heading3, label: 'Subheading', run: prefixLines('### ') },
  { key: 'h4', icon: Heading4, label: 'Small heading', run: prefixLines('#### ') },
  { sep: true, key: 's0' },
  { key: 'bold', icon: Bold, label: 'Bold (Ctrl+B)', run: wrap('**'), hotkey: 'b' },
  { key: 'italic', icon: Italic, label: 'Italic (Ctrl+I)', run: wrap('_'), hotkey: 'i' },
  { key: 'underline', icon: Underline, label: 'Underline (Ctrl+U)', run: wrap('<u>', '</u>'), hotkey: 'u' },
  { key: 'strike', icon: Strikethrough, label: 'Strikethrough (Ctrl+Shift+X)', run: wrap('~~'), hotkey: 'x', shift: true },
  { key: 'mark', icon: Highlighter, label: 'Highlight (Ctrl+Shift+H)', run: wrap('<mark>', '</mark>'), hotkey: 'h', shift: true },
  { key: 'code', icon: Code, label: 'Inline code', run: wrap('`', '`', 'code') },
  { key: 'link', icon: Link2, label: 'Link (Ctrl+K)', run: link, hotkey: 'k' },
  { sep: true, key: 's1' },
  { key: 'ul', icon: List, label: 'Bulleted list', run: prefixLines('- ') },
  { key: 'ol', icon: ListOrdered, label: 'Numbered list', run: prefixLines((i) => `${i + 1}. `) },
  { key: 'task', icon: ListChecks, label: 'Checklist', run: prefixLines('- [ ] ') },
  { key: 'quote', icon: Quote, label: 'Quote', run: prefixLines('> ') },
  { sep: true, key: 's2' },
  { key: 'codeblock', icon: SquareCode, label: 'Code block', run: codeBlock },
  { key: 'table', icon: Table, label: 'Table', run: insertBlock(TABLE, 'Column 1') },
  { key: 'hr', icon: Minus, label: 'Divider', run: insertBlock('---') },
];

/** Smallest changed range between two strings (so the edit can go through the browser's undo stack). */
const diffRange = (a, b) => {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  return { start, endA, text: b.slice(start, endB) };
};

/**
 * Markdown editor with a formatting toolbar, image upload and a live preview.
 * mode: write | preview | split (side by side on wide screens).
 */
export default function MarkdownEditor({ value, onChange, error, disabled, id, placeholder = 'Start writing…' }) {
  const ref = useRef(null);
  const fileRef = useRef(null);
  const [mode, setMode] = useState('write');
  const [uploading, setUploading] = useState(false);
  const { wordCount, readingMinutes } = measure(value);

  const apply = (transform) => {
    const el = ref.current;
    if (!el || disabled) return;
    const next = transform(value, el.selectionStart, el.selectionEnd);
    // insertText keeps Ctrl+Z working; fall back to a plain update where it isn't supported
    const { start, endA, text } = diffRange(value, next.value);
    let viaBrowser = false;
    try {
      el.focus();
      el.setSelectionRange(start, endA);
      viaBrowser = typeof document.execCommand === 'function' && document.execCommand('insertText', false, text) && el.value === next.value;
    } catch {
      viaBrowser = false;
    }
    if (!viaBrowser) onChange(next.value);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(next.start, next.end);
    });
  };

  const history = (command) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command);
    } catch {
      /* not supported */
    }
  };

  const uploadImage = async (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return toast.error('Use a JPG, PNG, WebP, AVIF or GIF image');
    if (file.size > 4 * 1024 * 1024) return toast.error('Image must be 4 MB or smaller');
    setUploading(true);
    try {
      const { data } = await ApiRequests.uploadImage(file);
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      apply(insertBlock(`![${alt}](${data.url})`));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
    return undefined;
  };

  const onKeyDown = (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const tool = TOOLS.find((t) => t.hotkey === e.key.toLowerCase() && !!t.shift === e.shiftKey);
    if (tool) {
      e.preventDefault();
      apply(tool.run);
    }
  };

  const showEditor = mode !== 'preview';
  const showPreview = mode !== 'write';

  return (
    <div className={cn('overflow-hidden rounded-xl border bg-white transition-shadow focus-within:border-navy-400 focus-within:shadow-ring', error ? 'border-danger-500' : 'border-line-strong')}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted px-2 py-1.5">
        <div className={cn('flex flex-wrap items-center gap-0.5', !showEditor && 'invisible')} role="toolbar" aria-label="Formatting">
          <IconButton icon={Undo2} label="Undo (Ctrl+Z)" size="xs" variant="ghost" onClick={() => history('undo')} disabled={disabled} />
          <IconButton icon={Redo2} label="Redo (Ctrl+Shift+Z)" size="xs" variant="ghost" onClick={() => history('redo')} disabled={disabled} />
          <span className="mx-1 h-5 w-px bg-line-strong" aria-hidden />
          {TOOLS.map((t) =>
            t.sep ? (
              <span key={t.key} className="mx-1 h-5 w-px bg-line-strong" aria-hidden />
            ) : (
              <IconButton key={t.key} icon={t.icon} label={t.label} size="xs" variant="ghost" onClick={() => apply(t.run)} disabled={disabled} />
            )
          )}
          <span className="mx-1 h-5 w-px bg-line-strong" aria-hidden />
          {uploading ? (
            <span className="flex size-7 items-center justify-center">
              <Spinner className="size-4" />
            </span>
          ) : (
            <IconButton icon={ImagePlus} label="Insert image" size="xs" variant="ghost" onClick={() => fileRef.current?.click()} disabled={disabled} />
          )}
          <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" onChange={(e) => uploadImage(e.target.files?.[0])} />
        </div>
        <SegmentedControl
          size="sm"
          aria-label="Editor view"
          value={mode}
          onChange={setMode}
          items={[
            { value: 'write', label: 'Write' },
            { value: 'preview', label: 'Preview' },
            { value: 'split', label: 'Side by side' },
          ]}
        />
      </div>

      <div className={cn('grid', mode === 'split' && 'lg:grid-cols-2')}>
        {showEditor && (
          <textarea
            ref={ref}
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              const file = [...(e.clipboardData?.files || [])].find((f) => IMAGE_TYPES.includes(f.type));
              if (file) {
                e.preventDefault();
                uploadImage(file);
              }
            }}
            onDrop={(e) => {
              const file = [...(e.dataTransfer?.files || [])].find((f) => IMAGE_TYPES.includes(f.type));
              if (file) {
                e.preventDefault();
                uploadImage(file);
              }
            }}
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={!!error || undefined}
            spellCheck
            className={cn('block min-h-[420px] w-full resize-y border-0 bg-transparent px-5 py-4 font-article text-[17px] leading-[1.75] text-ink outline-none placeholder:text-subtle', mode === 'split' && 'lg:border-r lg:border-line')}
          />
        )}
        {showPreview && (
          <div className={cn('min-h-[420px] overflow-y-auto px-5 py-4', mode === 'split' && 'hidden lg:block lg:max-h-[640px]')}>
            {value.trim() ? <Markdown source={value} /> : <p className="text-[13.5px] text-subtle italic">Nothing to preview yet.</p>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-muted px-4 py-1.5 text-[11.5px] text-muted">
        <span className="tabular">
          {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'} · {readingMinutes ? `${readingMinutes} min read` : 'no reading time yet'}
        </span>
        <span className="hidden sm:inline">
          Markdown: <code className="font-mono">**bold**</code> <code className="font-mono">_italic_</code> <code className="font-mono">~~strike~~</code> <code className="font-mono">## heading</code> · paste or drop images
        </span>
      </div>
    </div>
  );
}
