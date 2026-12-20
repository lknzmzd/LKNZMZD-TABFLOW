import { useId, useState } from 'react'
import {
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Coffee,
  Orbit,
  Globe2,
  CodeXml,
  Heart,
  Github,
  Triangle,
  Play,
} from 'lucide-react'
import type { Style } from './model'
import { host } from './model'

const palettes = {
  violet: ['#aa93ff', '#fce4fa', '#fdf7ff', '#b299f7', '#9173e1', '#7052cc', '#5236ad', '#362370'],
  blue: ['#87c4fc', '#e4f6ff', '#fff8dc', '#92c5fa', '#74aff4', '#4286df', '#2568c6', '#1b4799'],
  teal: ['#79d8d1', '#fffac8', '#ffffe8', '#89d1ba', '#4eb4a3', '#258d89', '#116863', '#074e52'],
  orange: ['#ffaf97', '#fff1bb', '#fff7cc', '#ffbc83', '#ff976d', '#ee7656', '#d34d46', '#982f40'],
  rose: ['#ff99ba', '#ffe9ef', '#fff7fc', '#fcafd0', '#ee83b7', '#dd598c', '#bb316a', '#8e265a'],
  indigo: ['#5c6eed', '#ffdce9', '#ffedd3', '#938bea', '#796bdc', '#5850be', '#4045a1', '#232966'],
}
export const styleIcons = {
  violet: Orbit,
  blue: BriefcaseBusiness,
  teal: ChartNoAxesCombined,
  orange: Coffee,
  rose: Heart,
  indigo: CodeXml,
}
export function Glyph({ style, size = 19 }: { style: Style; size?: number }) {
  const Icon = styleIcons[style]
  return <Icon size={size} strokeWidth={2} />
}
const rnd = (i: number) => Math.abs(Math.sin(i * 12.379) * 43578.21) % 1
function Woods({
  x,
  y,
  n,
  step,
  h,
  fill,
  slope = 0,
}: {
  x: number
  y: number
  n: number
  step: number
  h: number
  fill: string
  slope?: number
}) {
  return (
    <g fill={fill}>
      {Array.from({ length: n }, (_, i) => {
        const a = x + i * step,
          b = y + i * slope,
          h1 = h * (0.3 + rnd(i + 3) * 0.84)
        return (
          <path
            key={i}
            transform={'translate(' + a + ' ' + b + ') scale(' + h1 / 30 + ')'}
            d="M0-30 4-19 2-20 6-13 3-14 8-4 5-6 10 2H-9L-5-6-8-4-3-15-6-13-2-20-4-19Z"
          />
        )
      })}
    </g>
  )
}
function City({ p }: { p: string[] }) {
  return (
    <>
      {[0, 1, 2].map((z) => (
        <g key={z}>
          {Array.from({ length: 25 }, (_, i) => {
            const x = i * 14 - 4 + z * 2,
              w = 10 + rnd(i + z) * 14,
              h = 12 + rnd(2 * i + z * 9) * 33 + Math.sin(i / 9) * 12 - z * 12
            return <rect key={i} fill={p[3 + z]} x={x} y={114 - h} width={w} height={h + 15} />
          })}
        </g>
      ))}
      {[
        [9, 68, 25],
        [62, 80, 30],
        [99, 50, 24],
        [130, 69, 12],
        [155, 38, 25],
        [181, 56, 28],
        [224, 71, 26],
        [271, 54, 24],
        [300, 76, 21],
      ].map(([x, y, w], i) => (
        <g key={i}>
          <path
            d={'M' + x + ' 115V' + y + 'l' + w * 0.7 + ' -4 ' + w * 0.3 + ' 4V115'}
            fill={p[i % 2 ? 5 : 6]}
          />
          <path
            d={'M' + (x + w * 0.7) + ' 115V' + (y - 4) + 'l' + w * 0.3 + ' 4V115'}
            fill={p[7]}
            opacity=".48"
          />
          {Array.from({ length: Math.floor((113 - y) / 5) }, (_, j) => (
            <path
              key={j}
              d={'M' + (x + 2) + ' ' + (y + 3 + j * 5) + 'h' + w * 0.51}
              stroke="#fff"
              opacity={rnd(j + i) * 0.45}
            />
          ))}
        </g>
      ))}
      <path d="M201 115V42h3V29h5V21h2V8h1v13h2v8h5v13h3v73" fill={p[6]} />
      <path d="M212 22v93h10V42h-3V29h-5v-7" fill={p[7]} opacity=".55" />
      <path d="M204 49V97m4-52v55m8-53v48" stroke="#abdffe" strokeWidth="1.6" />
      <path
        fill={p[7]}
        d="M0 94h22V80h19v10h44v8h31V86h17v6h14v11h39V93h34v12h17V88h10v-9h19v17h37V83h17v33H0Z"
      />
      <path
        stroke="#bce6ff"
        strokeWidth="1.5"
        strokeDasharray="3 4"
        opacity=".65"
        d="M1 106h318M1 111h318"
      />
    </>
  )
}
function Palm({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}>
      <path d="M0 56Q9 27-4 1Q13 23 5 56" />
      <path d="M-3 3Q-23-8-33 10Q-21 2-18 6L-16 3-13 5Q-10 2-3 3M-4 2Q-22-7-22 25Q-16 12-14 14L-13 9-12 11Q-8 5-4 2M-4 2Q-24-20-29-7Q-19-9-18-6L-16-7-14-4-13-6ZM-3 3Q-8-15 5-21Q0-15 2-12L0-10 1-8-1-8ZM-3 3Q13-18 25-2L17-4 18-2 14-4 13-2 11-3ZM-3 2Q21-2 19 21L15 14 14 15 11 10 9 11 8 8Z" />
    </g>
  )
}
export function Scene({ style }: { style: Style }) {
  const p = palettes[style],
    id = useId().replace(/:/g, '')
  const space = style === 'violet' || style === 'indigo',
    city = style === 'blue',
    sea = style === 'orange' || style === 'rose'
  const sx = space ? 231 : city ? 249 : sea ? 202 : 192,
    sy = space ? 33 : city ? 49 : sea ? 61 : 39
  return (
    <svg className="scene" aria-hidden="true" viewBox="0 0 320 114" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id + 'sky'} x2="0" y2="1">
          <stop stopColor={p[0]} />
          <stop offset=".77" stopColor={p[1]} />
        </linearGradient>
        <linearGradient id={id + 'lake'} x2="0" y2="1">
          <stop stopColor={p[3]} />
          <stop offset="1" stopColor={p[5]} />
        </linearGradient>
      </defs>
      <rect width="320" height="114" fill={'url(#' + id + 'sky)'} />
      <circle cx={sx} cy={sy} r={sea ? 38 : 29} fill={p[2]} opacity=".16" />
      <circle cx={sx} cy={sy} r={sea ? 29 : 19} fill={p[2]} />
      {space &&
        Array.from({ length: 40 }, (_, i) => (
          <circle
            key={i}
            cx={rnd(i + 35) * 320}
            cy={rnd(i) * 52}
            r={i % 4 ? 0.7 : 1.3}
            fill="white"
            opacity=".86"
          />
        ))}
      <g fill="#fff" opacity={space ? 0.38 : 0.63}>
        <path d="M-5 45q30-2 40-12 16-9 24 0 13-2 21 5l45 7ZM91 27l16-3q4-6 13-5 16-12 29 1 4-1 8 3l29 4Z" />
        <path d="M215 52l25-5q12-10 23-5 10-10 18-7 12-11 24-9 15 0 22-4v30Z" />
        <path d="M-7 58h148v2H-7ZM190 31h37v1h-37Z" />
      </g>
      {city ? (
        <City p={p} />
      ) : space ? (
        <g>
          <path
            fill={p[3]}
            d="M0 88V49l51 10 28-14 24 12 23-3 28 13 27-10 17 5 21-7 19 5 22-11 20 9 16-14 26 6v66H0Z"
          />
          <path
            fill={p[4]}
            d="M-2 88 60 59l29 11 14-9 10 2 38-24 13 8 5-1 28 20 14-1 20 6 55-17 42 13v48H-2Z"
          />
          <path fill={p[5]} d="m51 106 75-44 12-2 13-21 14 11 5-1 28 20 18 2 39 24-56 22H51Z" />
          <path fill={p[3]} d="m151 39 14 11 5-1 28 20 18 2-47 3-4-10-12-8-4-6-11 10Z" />
          <path
            fill={p[1]}
            d="m124 56 27-17 14 10 5-1 17 14-13-6-4 2-10-6 2 6-11-12-11 12 2-7-11 6 2-3Z"
          />
          <path fill={p[5]} d="m195 96 53-30 18-3 20-12 37 10v60H196Z" />
          <path fill={p[6]} d="M0 66 44 71 87 93 174 106 263 80 325 73v45H0Z" />
          <Woods x={0} y={72} n={28} step={4} h={20} slope={1.04} fill={p[6]} />
          <Woods x={205} y={100} n={31} step={4} h={18} slope={-0.89} fill={p[6]} />
          <path fill={p[7]} d="M0 82Q60 90 107 109L190 117 320 82V126H0Z" />
          <Woods x={0} y={88} n={24} step={4} h={34} slope={0.96} fill={p[7]} />
          <Woods x={219} y={114} n={23} step={4.6} h={37} slope={-1.42} fill={p[7]} />
        </g>
      ) : (
        <>
          <path d="M0 54Q31 36 88 59T179 63T249 59T323 35V91H0Z" fill={p[3]} />
          <path d="M0 69Q51 46 109 64T215 71T320 53V91H0Z" fill={p[4]} />
          <path d="M0 58Q53 74 83 71T185 86Q236 81 259 69T320 64V110H0Z" fill={p[5]} />
          <rect y="84" width="320" height="34" fill={'url(#' + id + 'lake)'} />
          {Array.from({ length: 44 }, (_, i) => (
            <rect
              key={i}
              x={i % 2 ? rnd(i) * 320 : sx - 20 + rnd(i + 1) * 32}
              y={84 + rnd(i + 123) * 28}
              width={rnd(i + 24) * 26}
              height={i % 2 ? 0.8 : 1.6}
              rx="1"
              opacity={i % 2 ? 0.42 : 0.84}
              fill={p[2]}
            />
          ))}
          <path d="M0 68Q60 71 138 89L0 95ZM320 69Q291 76 236 89L320 90" fill={p[6]} />
          <path d="M0 85Q84 91 152 116H0ZM320 82Q278 88 218 116H320Z" fill={p[7]} />
          {sea ? (
            <g fill={p[7]}>
              <Palm x={61} y={43} s={1.22} />
              <Palm x={28} y={28} s={1.35} />
              <Palm x={98} y={70} s={0.62} />
              <Palm x={283} y={52} s={1.06} />
              <Palm x={311} y={41} s={1.3} />
            </g>
          ) : (
            <>
              <Woods x={0} y={70} n={30} step={4} h={27} fill={p[6]} slope={0.6} />
              <Woods x={259} y={87} n={16} step={4} h={21} fill={p[6]} slope={-1} />
              <Woods x={0} y={87} n={27} step={4} h={45} fill={p[7]} slope={0.75} />
              <Woods x={242} y={108} n={22} step={4} h={41} fill={p[7]} slope={-1.18} />
            </>
          )}
        </>
      )}
      {!space && (
        <g
          fill="none"
          stroke={p[7]}
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity=".8"
          transform={sea ? 'translate(6 6)' : 'translate(0 -5)'}
        >
          <path d="M114 43q4-1 6 3 2-5 7-5M137 35q4-1 6 3 2-4 6-4M145 48q3-1 5 2 2-4 5-4" />
        </g>
      )}
    </svg>
  )
}

export function Brand() {
  return (
    <div className="brand">
      <svg width="37" height="37" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="logo" x2="0.9" y2="1">
            <stop stopColor="#638aff" />
            <stop offset="1" stopColor="#274df3" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="62" height="62" rx="17" fill="url(#logo)" />
        {[18, 9, 0].map((y, i) => (
          <path
            key={y}
            transform={'translate(0 ' + (y + 1) + ')'}
            d="M12 19 29 10q3-1.6 6 0l17 9q2 1.4 0 3L35 32q-3 1.7-6 0L12 22q-2-1.6 0-3Z"
            fill="#fff"
            opacity={0.5 + i * 0.25}
          />
        ))}
      </svg>
      <div>
        TabFlow<small>LKNZMZD</small>
      </div>
    </div>
  )
}

function SampleIcon({ url }: { url: string }) {
  const site = host(url)
  if (site === 'github.com')
    return (
      <span style={{ background: '#17191f' }}>
        <Github size="78%" fill="white" />
      </span>
    )
  if (site === 'vercel.com')
    return (
      <span style={{ background: '#141414' }}>
        <Triangle size="64%" fill="white" />
      </span>
    )
  if (site === 'figma.com')
    return (
      <svg viewBox="0 0 24 24">
        <path fill="#f24e1e" d="M12 0H8a4 4 0 0 0 0 8h4Z" />
        <path fill="#ff7262" d="M12 0h4a4 4 0 0 1 0 8h-4Z" />
        <circle fill="#1abcfe" cx="16" cy="12" r="4" />
        <path fill="#a259ff" d="M12 8H8a4 4 0 0 0 0 8h4Z" />
        <path fill="#0acf83" d="M12 16H8a4 4 0 1 0 4 4Z" />
      </svg>
    )
  if (site === 'mail.google.com')
    return (
      <svg viewBox="0 0 24 24">
        <path fill="#4285f4" d="M0 5h4v16H0Z" />
        <path fill="#34a853" d="M20 5h4v16h-4Z" />
        <path fill="#ea4335" d="M0 3h3l9 7 9-7h3v6l-12 8L0 8Z" />
      </svg>
    )
  if (site === 'open.spotify.com')
    return (
      <span style={{ background: '#20d760', color: 'black' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 8q9-2.7 16 1M5 12q8-2.4 14 1M6 16q6-1.6 11 1" />
        </svg>
      </span>
    )
  if (site === 'youtube.com')
    return (
      <span style={{ background: '#f21a25', borderRadius: '30%', height: '78%' }}>
        <Play size="67%" fill="white" />
      </span>
    )
  if (site === 'platform.openai.com')
    return (
      <span style={{ background: '#10a37f' }}>
        <Orbit size="85%" />
      </span>
    )
  const [label, bg, fg] = (
    {
      'notion.so': ['N', 'white', '#151515'],
      'react.dev': ['⚛', '#132333', '#6cdcff'],
      'linear.app': ['◒', '#5659df'],
      'docs.google.com': ['≡', url.includes('sheets') ? '#18a065' : '#4285f4'],
      'calendar.google.com': ['31', '#3877ea'],
      'drive.google.com': ['▲', '#10a767'],
      'tradingview.com': ['Tᐁ', '#132036'],
      'finance.yahoo.com': ['y!', '#6912d2'],
      'investing.com': ['i', '#21252f'],
      'pinterest.com': ['P', '#df002b'],
      'app.slack.com': ['✣', '#7b3294'],
      'medium.com': ['M', '#111'],
    } as Record<string, string[]>
  )[site] ?? [site[0].toUpperCase(), '#738297']
  return (
    <span
      style={{
        background: bg,
        color: fg || 'white',
        borderRadius: '23%',
        boxShadow: fg ? 'inset 0 0 0 1.4px currentColor' : '',
      }}
    >
      {label}
    </span>
  )
}
export function Fav({ url, size = 21 }: { url: string; size?: number }) {
  const [fail, setFail] = useState(false)
  return (
    <span
      className="fav"
      style={{ width: size, height: size, fontSize: size * 0.68 }}
      aria-hidden="true"
    >
      {__DEMO__ ? (
        <SampleIcon url={url} />
      ) : fail ? (
        <Globe2 size={size} />
      ) : (
        <img
          width={size}
          height={size}
          onError={() => setFail(true)}
          alt=""
          src={chrome.runtime.getURL('/_favicon/?size=32&pageUrl=' + encodeURIComponent(url))}
        />
      )}
    </span>
  )
}
