// The index for AI agents (llmstxt.org): every page of the sidebar with its
// description, linked as Markdown.
import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { markdownPath } from '../markdown';
import { sidebar } from '../sidebar.mjs';

type Item = { label: string; slug: string } | { label: string; items: Item[] };

const flat = (items: Item[]): { label: string; slug: string }[] =>
  items.flatMap((item) => ('items' in item ? flat(item.items) : [item]));

export const GET: APIRoute = async ({ site }) => {
  const sections = await Promise.all(
    (sidebar as { label: string; items: Item[] }[]).map(async ({ label, items }) => {
      const links = await Promise.all(
        flat(items).map(async ({ label, slug }) => {
          const entry = await getEntry('docs', slug);
          return `- [${label}](${new URL(markdownPath(slug), site)}): ${entry!.data.description}`;
        }),
      );
      return `## ${label}\n\n${links.join('\n')}\n`;
    }),
  );
  return new Response(
    `# GhostRack

> GhostRack is a marketplace for VMs and containers on providers' hosts, at home and in data centers. Its catalog API answers without an account, with every offering's size, prices, location, hardware, CPU score and measured network.

These links are the pages as Markdown. A page for people has the same address with \`/\` in place of \`.md\`.

${sections.join('\n')}`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
};
