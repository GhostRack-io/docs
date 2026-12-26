// The pages in their reading order: the site's sidebar and llms.txt's sections.
export const sidebar = [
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
];
