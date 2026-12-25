// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// Code blocks are the website's command blocks: a sunken well in each mode,
// so there are two themes, which Starlight selects by its data-theme (its
// theme select and the system preference). Their colors are each mode's
// tokens of signal.toml (surface-sunken, text, text-muted, accent-strong),
// each at 4.5:1 or more on its well; minSyntaxHighlightingColorContrast
// keeps them as they are instead of Expressive Code's default 5.5.
const codeTheme = (name, type, { well, text, muted, string }) => ({
  name,
  type,
  colors: {
    'editor.background': well,
    'editor.foreground': text,
  },
  tokenColors: [
    { settings: { foreground: text } },
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: muted },
    },
    {
      scope: ['string.quoted', 'variable.other', 'punctuation.definition.string'],
      settings: { foreground: string },
    },
  ],
});
const signalCodeDark = codeTheme('signal-pro-dark', 'dark', {
  well: '#1c1b19',
  text: '#f1ede6',
  muted: '#a39d92',
  string: '#ff7a3d',
});
const signalCodeLight = codeTheme('signal-pro-light', 'light', {
  well: '#efece6',
  text: '#1b1916',
  muted: '#6b665e',
  string: '#c13c00',
});

export default defineConfig({
  site: 'https://docs.ghostrack.io',
  redirects: {
    '/guides/getting-started/': '/start/quick-start/',
    '/guides/managing-instances/': '/using/manage/',
    '/cli/': '/reference/cli/',
  },
  integrations: [
    starlight({
      title: 'GhostRack Docs',
      description: 'Public documentation for the GhostRack compute platform.',
      logo: { src: './src/assets/logo.svg', alt: 'GhostRack' },
      favicon: '/favicon.ico',
      head: [
        {
          tag: 'link',
          attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        },
      ],
      customCss: ['./src/styles/theme.css'],
      components: {
        // Head preloads the website's fonts (src/fonts/) under the hashed
        // names the build gives them.
        Head: './src/components/Head.astro',
        SiteTitle: './src/components/SiteTitle.astro',
      },
      expressiveCode: {
        // Dark first, as Starlight's :root is dark: the light theme's colors
        // are then --1, which the print rules in theme.css take.
        themes: [signalCodeDark, signalCodeLight],
        minSyntaxHighlightingColorContrast: 4.5,
        defaultProps: { frame: 'code', wrap: true },
        useStarlightUiThemeColors: false,
        styleOverrides: {
          codeBackground: 'var(--gh-surface-sunken)',
          codeForeground: 'var(--gh-text)',
          borderColor: 'var(--gh-surface-sunken)',
          borderRadius: 'var(--gh-radius)',
          codeFontFamily: 'var(--gh-font-mono)',
          codeFontSize: 'var(--gh-text-sm)',
          uiFontFamily: 'var(--gh-font-sans)',
          frames: {
            editorBackground: 'var(--gh-surface-sunken)',
            terminalBackground: 'var(--gh-surface-sunken)',
            editorActiveTabBackground: 'var(--gh-surface-sunken)',
            editorActiveTabForeground: 'var(--gh-text)',
            editorActiveTabIndicatorTopColor: 'transparent',
            editorActiveTabIndicatorBottomColor: 'var(--gh-accent)',
            editorTabBarBackground: 'var(--gh-surface-sunken)',
            editorTabBarBorderBottomColor: 'var(--gh-border)',
            terminalTitlebarBackground: 'var(--gh-surface-sunken)',
            terminalTitlebarBorderBottomColor: 'var(--gh-border)',
            terminalTitlebarForeground: 'var(--gh-text-secondary)',
            terminalTitlebarDotsForeground: 'var(--gh-border-strong)',
            terminalTitlebarDotsOpacity: '1',
            frameBoxShadowCssValue: 'none',
            // The copy button is quiet, as the website's: no border, the
            // secondary text, the surface under it on hover
            inlineButtonBackground: 'var(--gh-surface)',
            inlineButtonBackgroundIdleOpacity: '0',
            inlineButtonBackgroundHoverOrFocusOpacity: '1',
            inlineButtonBackgroundActiveOpacity: '1',
            inlineButtonForeground: 'var(--gh-text-secondary)',
            inlineButtonBorder: 'transparent',
            inlineButtonBorderOpacity: '0',
          },
        },
      },
      sidebar: [
        {
          label: 'Getting started',
          items: [
            { label: 'Quick start: your first instance', slug: 'start/quick-start' },
            { label: 'Funding your account', slug: 'start/funding' },
            { label: 'Pricing and billing', slug: 'start/pricing' },
          ],
        },
        {
          label: 'Using GhostRack',
          items: [
            { label: 'Finding and renting an instance', slug: 'using/rent' },
            { label: 'Connecting and networking', slug: 'using/networking' },
            { label: 'Managing instances', slug: 'using/manage' },
            { label: 'Backups and restore', slug: 'using/backups' },
            { label: 'Snapshots', slug: 'using/snapshots' },
            { label: 'AI agents on instances', slug: 'using/ai-agents' },
            { label: 'Temporary builders', slug: 'using/builders' },
            { label: 'NixOS deploys', slug: 'using/nixos' },
            { label: 'Amp orbs', slug: 'using/amp-orbs' },
            { label: 'Radicle CI', slug: 'using/radicle-ci' },
            { label: 'VPN connections', slug: 'using/vpn' },
            { label: 'Accounts and security', slug: 'accounts' },
            { label: 'Support', slug: 'using/support' },
          ],
        },
        {
          label: 'Providers',
          items: [
            { label: 'Becoming a provider', slug: 'providers/overview' },
            {
              label: 'Setting up a host',
              items: [
                { label: 'Hypervisor setup', slug: 'providers/hypervisor' },
                { label: 'Home mode', slug: 'providers/home-mode' },
                { label: 'Cloud mode', slug: 'providers/cloud-mode' },
                { label: 'Guest isolation', slug: 'providers/isolation' },
              ],
            },
            { label: 'Pricing and SLA', slug: 'providers/pricing' },
            { label: 'Operating a host', slug: 'providers/operations' },
            { label: 'Payouts', slug: 'providers/payouts' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { label: 'ghost CLI reference', slug: 'reference/cli' },
            { label: 'Catalog API', slug: 'reference/catalog-api' },
            { label: 'Hypervisor configuration', slug: 'reference/hypervisor-config' },
            { label: 'How the CPU score is measured', slug: 'reference/cpu-score' },
            { label: 'What the website counts', slug: 'reference/privacy' },
            { label: 'Glossary', slug: 'reference/glossary' },
            { label: 'FAQ and troubleshooting', slug: 'reference/faq' },
            { label: 'Terms, privacy and abuse', slug: 'reference/legal' },
          ],
        },
      ],
    }),
  ],
});
