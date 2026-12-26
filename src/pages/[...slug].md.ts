// Each page as Markdown at its address with .md, for AI agents.
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { toMarkdown } from '../markdown';

export const getStaticPaths = (async () => {
  const entries = await getCollection('docs');
  return entries.map((entry) => ({ params: { slug: entry.id || 'index' }, props: { entry } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ entry: CollectionEntry<'docs'> }> = ({ props: { entry }, site }) => {
  const { title, description } = entry.data;
  const page = new URL(entry.id === 'index' ? '/' : `/${entry.id}/`, site);
  let markdown: string;
  try {
    markdown = toMarkdown(entry.body ?? '', site!);
  } catch (error) {
    throw new Error(`${entry.id}: ${(error as Error).message}`);
  }
  return new Response(`# ${title}\n\n> ${description}\n\nPage: ${page}\n\n${markdown}`, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
