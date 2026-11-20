import { useMemo } from 'react';
import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import { mediaUrl } from '@/service/constants';
import { cn } from '@/utils/cn';

const attr = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const marked = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    // checklist boxes as plain marks (form inputs are stripped by the sanitizer)
    checkbox({ checked }) {
      return `<span class="task-box${checked ? ' is-checked' : ''}" aria-hidden="true"></span>`;
    },
    // uploaded images are stored as /api/v1/media/<id>; resolve them against the API
    image({ href, title, text }) {
      const src = mediaUrl(href) || '';
      return `<img src="${attr(src)}" alt="${attr(text)}"${title ? ` title="${attr(title)}"` : ''} loading="lazy">`;
    },
  },
});

/** Markdown → sanitized HTML (no scripts, styles, iframes or event handlers). */
export const renderMarkdown = (source) => {
  const html = marked.parse(String(source || ''), { async: false });
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'iframe', 'form', 'input'], ADD_ATTR: ['target'] });
};

/** Article body in the website's reading style. */
export default function Markdown({ source, className }) {
  const html = useMemo(() => renderMarkdown(source), [source]);
  return <div className={cn('article-prose', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
