/* Line icons for the brand's social profiles, in one set, used by the footer
   and the /link page. Only profiles that are filled in (config/brand.ts) show. */

import { BRAND } from '@/config/brand'

type Kind = 'instagram' | 'facebook' | 'linkedin' | 'tiktok' | 'phone' | 'email' | 'home' | 'grid' | 'pin' | 'bag'

export function Icon({ kind, className = 'h-[18px] w-[18px]' }: { kind: Kind; className?: string }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className, 'aria-hidden': true }
  switch (kind) {
    case 'instagram':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
        </svg>
      )
    case 'facebook':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M13.5 21v-7.5H16l.4-3h-2.9V8.8c0-.9.3-1.5 1.5-1.5h1.5V4.7a19 19 0 0 0-2.2-.1c-2.2 0-3.6 1.3-3.6 3.8v2.1H8.3v3h2.4V21" />
        </svg>
      )
    case 'linkedin':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
          <path d="M8 10.5V16M8 7.8v.1M11.5 16v-5.5M11.5 13c0-1.5 1-2.6 2.4-2.6s2.1 1 2.1 2.6V16" />
        </svg>
      )
    case 'tiktok':
      return (
        <svg {...common}>
          <path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.4 2 4 4.5 4.3" />
        </svg>
      )
    case 'phone':
      return (
        <svg {...common}>
          <path d="M5 4h3.5l1.5 4-2 1.3a11 11 0 0 0 5.7 5.7L15 13l4 1.5V18a2 2 0 0 1-2.2 2A16 16 0 0 1 3 6.2 2 2 0 0 1 5 4z" />
        </svg>
      )
    case 'email':
      return (
        <svg {...common}>
          <rect x="3" y="5.5" width="18" height="13" rx="2" />
          <path d="m3.5 7 8.5 6 8.5-6" />
        </svg>
      )
    case 'home':
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />
        </svg>
      )
    case 'grid':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
        </svg>
      )
    case 'pin':
      return (
        <svg {...common}>
          <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" />
          <circle cx="12" cy="10" r="2.4" />
        </svg>
      )
    case 'bag':
      return (
        <svg {...common}>
          <path d="M5 8h14l-1 12H6z" />
          <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
        </svg>
      )
  }
}

export const SOCIALS = (
  [
    ['instagram', 'Instagram', BRAND.social.instagram],
    ['facebook', 'Facebook', BRAND.social.facebook],
    ['linkedin', 'LinkedIn', BRAND.social.linkedin],
    ['tiktok', 'TikTok', BRAND.social.tiktok],
  ] as const
).filter(([, , url]) => Boolean(url))

export function SocialIcons({ className = '' }: { className?: string }) {
  if (!SOCIALS.length) return null
  return (
    <ul className={`flex gap-2 ${className}`}>
      {SOCIALS.map(([kind, label, url]) => (
        <li key={kind}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-paper transition-colors hover:border-ink hover:bg-ink hover:text-paper"
          >
            <Icon kind={kind} />
          </a>
        </li>
      ))}
    </ul>
  )
}

/** "Developed & designed by ErgonSite" — small, at the very bottom. */
export function Credit({ label, className = '' }: { label: string; className?: string }) {
  return (
    <a href={BRAND.credit.url} target="_blank" rel="noopener" className={`inline-flex items-center gap-1.5 hover:opacity-80 ${className}`}>
      <span>{label}</span>
      <span className="font-semibold tracking-tight">
        <span className="font-bold">E</span>rgonSite
      </span>
    </a>
  )
}
