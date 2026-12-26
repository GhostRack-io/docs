// The pages as Markdown, for AI agents: each page's source with the site's
// components written as plain Markdown. A component this does not know fails
// the build, so a page never shows one as text.

/** The address of a page's Markdown copy, from its content ID. */
export function markdownPath(id: string): string {
  return `/${id || 'index'}.md`;
}

// Wrappers whose content stands on its own.
const WRAPPER = /^\s*<\/?(?:Tabs|TabItem|Steps|IconCard|div)(?:\s[^>]*)?>\s*$/;
const ANCHOR = /^\s*<span id="[^"]*"><\/span>\s*$/;

function attribute(tag: string, name: string): string {
  const value = new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
  if (value === undefined) throw new Error(`${tag.trim()} has no ${name}`);
  return value;
}

/** Links between pages lead to the Markdown copies, by their full address. */
function absoluteLinks(line: string, site: URL): string {
  return line.replace(/\]\(\/([^)#\s]*?)\/?(#[^)\s]*)?\)/g, (_, id: string, hash = '') =>
    `](${new URL(markdownPath(id), site)}${hash})`);
}

export function toMarkdown(body: string, site: URL): string {
  const lines: string[] = [];
  let fence: string | undefined;
  let aside: string | undefined;
  let card = false;
  const push = (line: string) => {
    const quoted = aside === undefined ? line : `${aside}> ${line.slice(aside.length)}`.trimEnd();
    // A dropped line leaves no second blank one.
    if (!fence && !line.trim() && (lines.at(-1) ?? '').replace(/^\s*>?\s*/, '') === '') return;
    lines.push(quoted);
  };

  for (const line of body.split('\n')) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      push(line);
      if (marker?.startsWith(fence) && line.trim() === marker) fence = undefined;
      continue;
    }
    if (marker) {
      push(line);
      fence = marker;
      continue;
    }

    const open = /^(\s*):::([a-z]+)(?:\[(.*)\])?\s*$/.exec(line);
    if (open) {
      const [, indent, kind, title] = open;
      const name = kind[0].toUpperCase() + kind.slice(1);
      aside = indent;
      push(`${indent}**${title ? `${name}: ${title}` : name}**`);
      push('');
      continue;
    }
    if (aside !== undefined && /^\s*:::\s*$/.test(line)) {
      aside = undefined;
      continue;
    }

    if (/^\s*<TabItem\s/.test(line)) {
      push(`**${attribute(line, 'label')}:**`);
    } else if (/^\s*<IconCard\s/.test(line)) {
      push(absoluteLinks(`- [${attribute(line, 'title')}](${attribute(line, 'link')}):`, site));
      card = true;
    } else if (/^\s*<\/IconCard>\s*$/.test(line)) {
      card = false;
    } else if (WRAPPER.test(line) || ANCHOR.test(line) || /^import\s.*\sfrom\s+['"]/.test(line)) {
      continue;
    } else {
      // A code span's placeholders, as <INSTANCE>, are all capitals.
      const unknown = /<\/?[A-Z][a-z]|^\s*:::/.exec(line.replace(/`[^`]*`/g, ''));
      if (unknown) throw new Error(`no Markdown form for: ${line.trim()}`);
      push(absoluteLinks(card ? `  ${line.trim()}` : line, site));
    }
  }
  return `${lines.join('\n').trim()}\n`;
}
