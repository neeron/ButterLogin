import { defineConfig, presetIcons, presetWind4 } from 'unocss'

export default defineConfig({
  presets: [
    presetWind4({
      dark: 'media',
      preflights: {
        reset: true,
      },
    }),
    presetIcons({
      scale: 1,
      warn: true,
      collections: {
        lucide: () => import('@iconify-json/lucide/icons.json').then((i) => i.default),
      },
      extraProperties: {
        display: 'inline-block',
        'vertical-align': 'middle',
        'flex-shrink': '0',
      },
    }),
  ],
  theme: {
    colors: {
      cream: '#EDE7E3',
      teal: '#16697A',
      surface: 'var(--bl-bg)',
      ink: {
        DEFAULT: 'var(--bl-fg)',
        muted: 'var(--bl-fg-muted)',
      },
      line: {
        DEFAULT: 'var(--bl-border)',
        focus: 'var(--bl-border-focus)',
      },
      subtle: {
        DEFAULT: 'var(--bl-surface-subtle)',
        focus: 'var(--bl-surface-subtle-focus)',
      },
      primary: {
        DEFAULT: 'var(--bl-btn-bg)',
        fg: 'var(--bl-btn-fg)',
        hover: 'var(--bl-btn-hover)',
      },
      success: 'var(--bl-success)',
      error: 'var(--bl-error)',
      warning: 'var(--bl-warning)',
    },
    font: {
      sans: "'Nimbus Sans L', Helvetica, Arial, sans-serif",
      mono: "'JetBrains Mono', 'Courier New', monospace",
    },
    leading: {
      tight: '1.2',
      normal: '1.5',
      relaxed: '1.65',
    },
  },
  rules: [
    ['animate-content-enter', { animation: 'contentEnter 0.4s ease both' }],
    ['animate-alert-enter', { animation: 'alertEnter 0.25s ease both' }],
    ['animate-success-pop', { animation: 'successPop 0.4s ease both 0.1s' }],
    ['animate-slide-up-fade', { animation: 'slideUpFade 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }],
    ['animate-spin-fast', { animation: 'spin 0.65s linear infinite' }],
  ],
  shortcuts: {
    'login-layout':
      'flex items-center justify-start min-h-screen py-16 px-[clamp(2rem,8vw,10rem)] max-[600px]:items-start max-[600px]:px-6 max-[600px]:pt-[20vh] max-[600px]:pb-12',
    'login-content':
      'relative w-full max-w-[440px] max-[600px]:max-w-full animate-content-enter',
    'login-heading':
      'text-[clamp(2rem,5vw,2.75rem)] font-bold text-ink leading-tight mb-8 tracking-[-0.02em]',
    'step-heading': 'text-xl font-semibold text-ink leading-tight mb-6',
    'form-group': 'mb-5',
    'form-label': 'block text-sm font-medium text-ink-muted mb-2 tracking-[0.01em]',
    'form-input':
      'w-full py-3 px-0 font-sans text-base text-ink bg-transparent border-0 border-b-[1.5px] border-solid border-line rounded-none outline-none transition-colors duration-140 appearance-none hover:border-line-focus focus:border-ink placeholder:text-ink-muted',
    'form-input-otp': 'text-left text-xl font-medium tracking-[0.35em] font-mono',
    'form-hint': 'text-xs text-ink-muted mt-2 leading-relaxed',
    btn: 'inline-flex items-center justify-center gap-2 py-3 px-6 font-sans text-sm font-semibold rounded-sm cursor-pointer transition-all duration-220 no-underline leading-normal tracking-[0.02em] disabled:opacity-40 disabled:cursor-not-allowed',
    'btn-primary':
      'btn border-0 text-primary-fg bg-primary w-full mt-2 enabled:hover:bg-primary-hover',
    'btn-secondary':
      'btn text-ink bg-transparent border-[1.5px] border-solid border-line w-full mt-2 enabled:hover:border-ink',
    'btn-ghost':
      'btn border-0 text-ink-muted bg-transparent py-1 px-0 text-sm font-medium w-auto enabled:hover:text-ink',
    'back-button':
      'inline-flex items-center gap-1 p-0 mb-6 text-sm font-medium text-ink-muted bg-transparent border-0 cursor-pointer transition-colors duration-140 font-sans hover:text-ink',
    'method-card':
      'flex items-center gap-3 py-3 px-4 border-[1.5px] border-solid border-line rounded-md cursor-pointer transition-colors duration-140 text-left font-sans text-ink bg-transparent w-full hover:border-ink',
    alert:
      'flex items-start gap-2 py-3 px-4 rounded-md text-sm leading-relaxed mb-5 border-0 animate-alert-enter',
    'alert-error': 'alert bg-error/4 dark:bg-black/5 text-error',
    'alert-success': 'alert bg-success/8 dark:bg-black/5 text-success',
    'alert-warning': 'alert bg-warning/4 dark:bg-black/5 text-warning',
    'user-badge':
      'inline-flex items-center gap-2 py-1 pr-3 pl-2 border-[1.5px] border-solid border-line rounded-full text-sm text-ink-muted mb-5 w-fit',
    'user-badge-avatar':
      'size-[22px] rounded-full bg-ink flex items-center justify-center text-[0.65rem] font-bold text-surface',
    'saml-badge':
      'inline-flex items-center gap-2 py-1 px-3 border border-solid border-warning rounded-sm text-xs text-warning font-medium mb-5',
    'verified-badge':
      'inline-flex items-center gap-1 py-1 px-2 border border-solid border-success rounded-sm text-xs text-success font-medium',
    'verified-badge-secondary':
      'inline-flex items-center gap-1 py-1 px-2 border border-solid border-line rounded-sm text-xs text-ink font-medium bg-transparent cursor-pointer transition-all duration-140 hover:bg-subtle hover:border-ink',
    divider:
      "flex items-center gap-4 mt-6 mb-4 text-ink-muted text-xs uppercase tracking-[0.08em] font-medium before:content-[''] before:flex-1 before:h-px before:bg-line after:content-[''] after:flex-1 after:h-px after:bg-line",
    'session-info':
      'border-[1.5px] border-solid border-line rounded-md py-3 px-4 mb-5 divide-y divide-line',
    'session-info-row': 'flex justify-between items-center py-2',
    'session-info-label':
      'text-xs text-ink-muted uppercase tracking-[0.05em] font-medium',
    'session-info-value': 'text-sm text-ink font-medium font-mono',
    spinner:
      'inline-block size-[18px] border-2 border-solid border-white/30 border-t-current rounded-full animate-spin-fast',
    'spinner-sm': 'spinner size-[14px]',
    'spinner-lg': 'spinner size-[28px] border-[3px]',
    'success-icon':
      'inline-flex items-center justify-center size-[52px] rounded-md border-[1.5px] border-solid border-success mb-5 animate-success-pop',
    'auth-footer-link':
      'text-ink-muted underline underline-offset-[3px] transition-colors duration-140 hover:text-ink',
  },
})
