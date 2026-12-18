import { sanitizeHtml } from '@/lib/sanitizeHtml';

const DESCRIPTION_LIMIT = 160;

/** Plain text of the sanitized CMS HTML (what the server will store) via an inert document: nothing is executed or fetched. */
export function plainText(html: string): string {
  const text = new DOMParser().parseFromString(sanitizeHtml(html), 'text/html').body.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim();
}

export interface SnippetInput {
  title: string;
  metaTitle: string;
  metaDescription: string;
  contentHtml: string;
  titleTemplate: string | undefined;
  origin: string;
  path: string;
}

/** Same rules as the server head: meta title verbatim, else the template around the title. */
export function buildSnippet(input: SnippetInput): { title: string; description: string; url: string } {
  const metaTitle = input.metaTitle.trim();
  const template = input.titleTemplate;
  const title = metaTitle !== ''
    ? metaTitle
    : template && template.includes('%s') ? template.split('%s').join(input.title.trim()) : input.title.trim();
  const metaDescription = input.metaDescription.trim();
  const description = metaDescription !== '' ? metaDescription : plainText(input.contentHtml).slice(0, DESCRIPTION_LIMIT);
  return { title, description, url: `${input.origin}${input.path}` };
}
