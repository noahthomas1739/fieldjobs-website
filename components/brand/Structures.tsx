import { useId, type CSSProperties, type ReactNode, type SVGProps } from 'react'
import type { IndustryId } from '@/lib/options'

/*
 * Site drawings, one per industry, in elevation on a shared ground line at y = 0.
 * They sit side by side in the home page skyline and stand alone elsewhere, so
 * every drawing uses the same scale and line weights (see .drawing in globals.css).
 */

// pathLength lets every line trace over the same 0 to 1 range, whatever its size.
const P = (props: SVGProps<SVGPathElement>) => <path pathLength={1} {...props} />
const C = (props: SVGProps<SVGCircleElement>) => <circle pathLength={1} {...props} />
const R = (props: SVGProps<SVGRectElement>) => <rect pathLength={1} {...props} />

const vars = (values: Record<string, string | number>) => values as CSSProperties
const range = (count: number) => Array.from({ length: count }, (_, i) => i)
const spin = (x: number, y: number, period: string) => ({ transformOrigin: `${x}px ${y}px`, ...vars({ '--period': period }) })

function Beacon({ x, y, delay = '0s' }: { x: number; y: number; delay?: string }) {
  return <circle className="lamp beacon" cx={x} cy={y} r={2} style={vars({ '--delay': delay })} />
}

function Lattice({ left, right, levels }: { left: [number, number]; right: [number, number]; levels: number[] }) {
  // left/right are [x at the bottom, x at the top]; levels are heights from bottom to top.
  const span = levels[levels.length - 1] - levels[0]
  const at = ([from, to]: [number, number], y: number) => from + ((to - from) * (y - levels[0])) / span
  return <>{levels.slice(0, -1).map((y, i) => {
    const next = levels[i + 1]
    return <P key={y} className="fine" d={`M${at(left, y)},${-y} L${at(right, next)},${-next} M${at(right, y)},${-y} L${at(left, next)},${-next} H${at(right, next)}`} />
  })}</>
}

function Rotor({ x, y, blade, period }: { x: number; y: number; blade: number; period: string }) {
  return (
    <g className="turn" style={spin(x, y, period)}>
      {[0, 120, 240].map((angle) => (
        <P key={angle} className="solid" transform={`rotate(${angle} ${x} ${y})`} d={`M${x},${y} C${x + blade * 0.09},${y - blade * 0.16} ${x + blade * 0.055},${y - blade * 0.5} ${x + 0.6},${y - blade} C${x - 1.6},${y - blade * 0.5} ${x - 1.8},${y - blade * 0.18} ${x},${y} Z`} />
      ))}
      <circle className="static solid" cx={x} cy={y} r={blade * 0.05 + 0.8} />
    </g>
  )
}

function Mining() {
  return (
    <>
      <P className="fine" d="M2,0 L24,-27 L46,0 M14,-14 l5,4 M22,-22 l7,8 M27,-20 l9,11" />
      <P className="hidden-line" d="M54,0 V27 M66,0 V27" />
      <P className="solid" d="M54,0 V-116 M66,0 V-116 M50,-116 H72 M66,-112 L102,0 M66,-74 L88,-44" />
      <Lattice left={[54, 54]} right={[66, 66]} levels={[0, 22, 44, 66, 88, 116]} />
      <P d="M46,-116 L60,-146 L74,-116" />
      <g className="turn" style={spin(60, -127, '18s')}>
        <C cx={60} cy={-127} r={11.5} />
        <P className="fine" d="M60,-138.500 V-115.500 M50.040,-132.750 L69.960,-121.250 M50.040,-121.250 L69.960,-132.750" />
      </g>
      <C className="solid" cx={60} cy={-127} r={2.2} />
      <P className="fine" d="M48.500,-127 V16 M71,-124 L111,-22" />
      <R x={45.500} y={16} width={6} height={9} rx={1} />
      <P className="solid" d="M98,0 V-20 L110,-28 L122,-20 V0 M106,0 V-11 H114 V0" />
      <Beacon x={60} y={-149} delay="1.1s" />
    </>
  )
}

function OilGas() {
  return (
    <>
      <P className="fine" d="M20,-120 L2,0 M20,-120 L38,0 M17,-60 H23 M17,-90 H23 M17,-30 H23" />
      <P d="M18.500,0 V-128 M21.500,0 V-128" />
      <path className="lamp flare" d="M20,-130 C13,-137 21,-142 18,-153 C27,-146 28,-137 20,-130 Z" />
      <P className="solid" d="M48,0 V-142 A8,8 0 0 1 64,-142 V0" />
      <P className="fine" d="M42,-118 H70 M42,-88 H70 M42,-58 H70 M42,-28 H70 M44,-118 v-6 M68,-118 v-6 M44,-88 v-6 M68,-88 v-6 M44,-58 v-6 M68,-58 v-6 M70,-118 V-28" />
      <P d="M56,-150 V-158 H79 V-100" />
      <P className="solid" d="M73,0 V-94 A6,6 0 0 1 85,-94 V0" />
      <P className="fine" d="M73,-70 H85 M73,-46 H85 M73,-22 H85" />
      <C className="solid" cx={111} cy={-29} r={20} />
      <P className="fine" d="M91,-29 C97,-24 125,-24 131,-29 M111,-49 C104,-40 104,-18 111,-9 M111,-49 V-54" />
      <P d="M96,-16 V0 M126,-16 V0 M111,-9 V0" />
      <P className="fine" d="M85,-10 H92 M64,-10 H73 M64,-15 H73" />
    </>
  )
}

function Nuclear() {
  return (
    <>
      <path className="drift" d="M34,-140 c-7,-9 6,-13 1,-24" />
      <path className="drift" d="M46,-140 c-7,-10 8,-15 2,-28" style={vars({ '--delay': '2.4s' })} />
      <path className="drift" d="M57,-140 c-6,-8 6,-12 2,-21" style={vars({ '--delay': '4.6s' })} />
      <P className="solid" d="M8,-11 C17,-46 24,-76 24,-104 C24,-116 22.500,-124 21,-132 H69 C67.500,-124 66,-116 66,-104 C66,-76 73,-46 82,-11 Z" />
      <P d="M21,-132 C27,-136.500 63,-136.500 69,-132 C63,-128.500 27,-128.500 21,-132 Z" />
      <P className="fine" d="M24,-11 C31,-46 34.500,-76 34.500,-104 C34.500,-115 33.700,-123 33,-129 M45,-11 V-129 M66,-11 C59,-46 55.500,-76 55.500,-104 C55.500,-115 56.300,-123 57,-129" />
      <P d="M8,-11 L12,0 L18,-11 L24,0 L30,-11 L36,0 L42,-11 L48,0 L54,-11 L60,0 L66,-11 L72,0 L78,-11 L82,0" />
      <P className="solid" d="M92,0 V-54 A15,15 0 0 1 122,-54 V0" />
      <P className="fine" d="M92,-54 H122 M92,-28 H122 M107,-69 V-54" />
      <C cx={107} cy={-14} r={4.500} />
      <P d="M128,0 V-88 M131,0 V-88" />
      <Beacon x={129.500} y={-92} delay="0.4s" />
    </>
  )
}

function PowerGeneration() {
  return (
    <>
      <path className="drift" d="M27,-176 c-6,-7 6,-10 1,-18" style={vars({ '--delay': '1.2s' })} />
      <P className="solid" d="M18,0 L22.500,-170 H31.500 L36,0" />
      <P className="fine" d="M22.200,-158 H31.800 M22,-146 H32 M21.200,-120 H32.800 M20,-76 H34" />
      <P className="fine" d="M35,-34 H46 M35,-26 H46" />
      <P className="solid" d="M46,0 V-98 H80 V0 M80,-58 H108 V0" />
      <P className="fine" d="M46,-86 H80 M46,-74 H80 M46,-62 H80 M46,-50 H80 M57,-98 V-108 H69 V-98 M86,-46 h5 v8 h-5 z M97,-46 h5 v8 h-5 z M86,-28 h5 v8 h-5 z M97,-28 h5 v8 h-5 z M56,0 V-16 H70 V0" />
      <Beacon x={27} y={-158} />
      <Beacon x={27} y={-120} delay="1.6s" />
    </>
  )
}

function Transmission() {
  const arms: [number, number][] = [[100, 36], [122, 30], [144, 24]]
  const id = useId()
  return (
    <>
      <defs>
        {[['west', -150, -40], ['east', 250, 150]].map(([side, far, near]) => (
          <linearGradient key={side} id={`${id}${side}`} gradientUnits="userSpaceOnUse" x1={far} x2={near} y1={0} y2={0}>
            <stop stopColor="currentColor" stopOpacity={0} />
            <stop offset={1} stopColor="currentColor" />
          </linearGradient>
        ))}
      </defs>
      {arms.map(([y, reach]) => (
        <g key={y}>
          <P className="fine" stroke={`url(#${id}west)`} d={`M${48 - reach},${-y + 9} Q${-34 - reach * 0.4},${-y + 38} -150,${-y + 20}`} />
          <P className="fine" stroke={`url(#${id}east)`} d={`M${48 + reach},${-y + 9} Q${132 + reach * 0.4},${-y + 42} 250,${-y + 61}`} />
        </g>
      ))}
      <P className="solid" d="M30,0 L42.500,-92 V-150 L48,-164 L53.500,-150 V-92 L66,0" />
      <Lattice left={[30, 42.500]} right={[66, 53.500]} levels={[0, 28, 52, 74, 92]} />
      <Lattice left={[42.500, 42.500]} right={[53.500, 53.500]} levels={[92, 111, 130, 150]} />
      {arms.map(([y, reach]) => (
        <P key={y} d={`M42.500,${-y - 8} L${48 - reach},${-y} H${48 + reach} L53.500,${-y - 8} M${48 - reach},${-y} v7 M${48 + reach},${-y} v7`} />
      ))}
      {arms.map(([y, reach]) => [48 - reach, 48 + reach].map((x) => <circle key={`${y}${x}`} className="static solid" cx={x} cy={-y + 8.500} r={1.600} />))}
    </>
  )
}

function DataCenter() {
  return (
    <>
      <P className="solid" d="M8,0 V-46 H124 V0" />
      <P className="fine" d="M8,-40 H124 M24.500,-40 V0 M41,-40 V0 M57.500,-40 V0 M74,-40 V0 M90.500,-40 V0 M107,-40 V0" />
      {range(6).map((i) => (
        <g key={i}>
          <R className="solid" x={13 + i * 18.500} y={-58} width={13.500} height={12} rx={1} />
          <P className="fine" d={`M${15 + i * 18.500},-61 H${24.500 + i * 18.500} M${19.750 + i * 18.500},-61 V-58 M${16 + i * 18.500},-54 h7.500 M${16 + i * 18.500},-51 h7.500`} />
        </g>
      ))}
      {range(7).map((i) => (
        <P key={i} className="fine" d={`M${12 + i * 16.500},-32 h8.500 M${12 + i * 16.500},-28 h8.500 M${12 + i * 16.500},-24 h8.500`} />
      ))}
      {range(7).map((i) => (
        <circle key={i} className="lamp beacon" cx={16.250 + i * 16.500} cy={-12} r={1.300} style={vars({ '--delay': `${(i * 0.37) % 1.9}s` })} />
      ))}
      <P d="M0,0 V-30 M-8,0 V-30 M-10,-30 H4 M-8,-22 L0,-14 M0,-22 L-8,-14" />
    </>
  )
}

function Manufacturing() {
  return (
    <>
      <P className="solid" d="M8,0 V-60 L32,-36 V-60 L56,-36 V-60 L80,-36 V0" />
      <P className="fine" d="M8,-36 H80 M12,-54 V-36 M16,-50 V-36 M36,-54 V-36 M40,-50 V-36 M60,-54 V-36 M64,-50 V-36" />
      <P d="M16,0 V-20 H36 V0" />
      <P className="fine" d="M16,-15 H36 M16,-10 H36 M16,-5 H36 M46,-22 h8 v9 h-8 z M62,-22 h8 v9 h-8 z" />
      <P d="M92,0 L97,-72 M116,0 L111,-72 M104,-72 V0" />
      <P className="fine" d="M94.300,-34 H113.700 M92.500,-6 L113.700,-34 M115.500,-6 L94.300,-34 M94.300,-34 L111,-72 M113.700,-34 L97,-72" />
      <P className="solid" d="M92,-72 H116 V-94 L104,-104 L92,-94 Z M92,-94 H116" />
      <Beacon x={104} y={-107} delay="2s" />
    </>
  )
}

function Construction() {
  return (
    <>
      <P className="solid" d="M6,0 V-88 M22,0 V-88 M38,0 V-74 M54,0 V-66" />
      <P d="M4,-22 H56 M4,-44 H56 M4,-66 H56 M4,-88 H24" />
      <P className="fine" d="M6,-88 v-7 M22,-88 v-7 M38,-74 v-6 M6,-22 L22,-44 M38,0 L54,-22 M22,-44 L38,-66" />
      <P d="M66,0 V-150 M75,0 V-150 M61,0 H80" />
      <Lattice left={[66, 66]} right={[75, 75]} levels={[0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150]} />
      <P className="solid" d="M64,-150 H77 V-160 H64 Z" />
      <P d="M64,-154 H-6 L2,-161 H64 M77,-154 H106 M77,-161 H102 L106,-154 M70.500,-184 L65,-161 M70.500,-184 L76,-161" />
      <P className="fine" d="M70.500,-184 L20,-161 M70.500,-184 L100,-161 M2,-161 L9,-154 L16,-161 L23,-154 L30,-161 L37,-154 L44,-161 L51,-154 L58,-161 L64,-154" />
      <R className="solid" x={94} y={-154} width={11} height={13} />
      <g className="travel" style={vars({ '--run': '34px' })}>
        <P d="M12,-154 V-116 M9,-153 H15" />
        <P className="fine" d="M12,-116 L3,-107 M12,-116 L21,-107" />
        <R className="solid" x={1} y={-107} width={22} height={4} />
      </g>
      <Beacon x={70.500} y={-186} delay="0.8s" />
    </>
  )
}

function Aerospace() {
  return (
    <>
      <P className="solid" d="M4,0 V-44 Q64,-104 124,-44 V0" />
      <P d="M11,0 V-42 Q64,-93 117,-42 V0" />
      <P className="fine" d="M11,-42 L20,-56 L27,-51.500 L36,-66 L43,-60 L53,-72.500 L64,-65 L75,-72.500 L85,-60 L92,-66 L101,-51.500 L108,-56 L117,-42" />
      <C className="solid" cx={64} cy={-25} r={12.500} />
      <P className="fine" d="M55.500,-30 Q64,-35 72.500,-30 M55.500,-30 L57.500,-26.500 H70.500 L72.500,-30 M64,-33 V-26.500" />
      <P className="solid" d="M52,-20 L18,-27 L18,-28.500 L53,-26 M76,-20 L110,-27 L110,-28.500 L75,-26" />
      <P d="M64,-37.500 V-56 M50,-40 L64,-37.500 L78,-40" />
      <C className="solid" cx={39} cy={-17} r={5.500} />
      <C className="solid" cx={89} cy={-17} r={5.500} />
      <circle className="static" cx={39} cy={-17} r={1.500} />
      <circle className="static" cx={89} cy={-17} r={1.500} />
      <P className="fine" d="M64,-12.500 V-3 M52,-17 V-3 M76,-17 V-3" />
      <P d="M62.500,-3 v3 M65.500,-3 v3 M50.500,-3 v3 M53.500,-3 v3 M74.500,-3 v3 M77.500,-3 v3" />
    </>
  )
}

function PulpPaper() {
  return (
    <>
      <path className="drift" d="M72,-146 c-6,-8 6,-11 1,-21" style={vars({ '--delay': '3s' })} />
      <P className="fine" d="M0,0 Q14,-31 23,-33 Q34,-28 46,0 M11,-14 l4,3 M20,-24 l5,4 M27,-16 l5,4" />
      <P d="M21,-41 L64,-133 M25,-39 L68,-131" />
      <P className="fine" d="M33,-62 V0 M50,-98 V0 M33,-34 L50,-34 M33,0 L50,-34 M33,-34 L50,-68 M27,-50 l4,2 M35,-67 l4,2 M43,-84 l4,2 M51,-101 l4,2 M59,-118 l4,2" />
      <P className="solid" d="M60,0 V-56 L64,-64 V-130 A8,8 0 0 1 80,-130 V-64 L84,-56 V0" />
      <P className="fine" d="M60,-56 H84 M64,-64 H80 M64,-98 H80 M60,-28 H84 M58,-98 H64 M58,-98 V-56" />
      <P className="solid" d="M90,0 V-74 H112 V0" />
      <P className="fine" d="M90,-62 H112 M90,-50 H112 M90,-38 H112 M96,0 V-14 H106 V0" />
      <P d="M97,-74 V-100 M102,-74 V-100" />
    </>
  )
}

function Renewable() {
  return (
    <>
      <P d="M21,0 L22.300,-82 M25,0 L23.700,-82" />
      <Rotor x={23} y={-84} blade={30} period="9s" />
      <P d="M58.500,0 L60.200,-126 M63.500,0 L61.800,-126" />
      <P className="solid" d="M57,-126 H70 L68,-133 H57 Z" />
      <Rotor x={59.500} y={-129.500} blade={50} period="14s" />
      {[78, 92, 106].map((x) => (
        <g key={x}>
          <P className="solid" d={`M${x - 6},-7 L${x + 5},-19 L${x + 8},-16.500 L${x - 3},-4.500 Z`} />
          <P d={`M${x + 1},-11 V0`} />
        </g>
      ))}
      <Beacon x={64} y={-136} delay="2.4s" />
    </>
  )
}

function Defense() {
  return (
    <>
      <P className="solid" d="M14,-15 H78 L81,-20 H128 L116,5 H20 Z" />
      <P className="fine" d="M16,-6 H121 M28,-15 V-18 M20,-18 H32 M20,-15 v-3" />
      <P className="solid" d="M36,-15 V-28 H50 V-38 H62 V-48 H76 L81,-38 H88 L92,-20" />
      <P className="fine" d="M64,-43 H78 M50,-32 H86 M40,-22 h4 M50,-24 h4 M60,-24 h4 M70,-24 h4" />
      <P className="solid" d="M40,-28 V-40 H48 V-28" />
      <P d="M64,-48 L68,-86 L72,-48 M61,-64 H75 M63,-74 H73" />
      <P className="fine" d="M65.300,-60 H70.700 M68,-86 V-96" />
      <P className="solid" d="M100,-20 V-27 H109 L112,-20 M109,-25 L121,-29" />
      <P d="M17,-15 V-29 L25,-26 L17,-23" />
      <Beacon x={68} y={-98} delay="1.4s" />
    </>
  )
}

function Offshore() {
  return (
    <>
      <P d="M36,-46 L30,4 M86,-46 L92,4 M61,-46 V4" />
      <P className="hidden-line" d="M30,4 L27,30 M92,4 L95,30 M61,4 V30 M30,6 L61,28 M92,6 L61,28" />
      <P className="fine" d="M35,-40 L61,-6 M87,-40 L61,-6 M31,-6 H91" />
      <P className="solid" d="M24,-46 H98 V-53 H24 Z M28,-61 H94 V-68 H28 Z" />
      <P className="fine" d="M34,-53 V-61 M50,-53 V-61 M72,-53 V-61 M88,-53 V-61" />
      <P d="M42,-68 L50.500,-142 H57.500 L66,-68" />
      <Lattice left={[42, 50.500]} right={[66, 57.500]} levels={[68, 90, 108, 124, 142]} />
      <P className="solid" d="M70,-68 V-80 H82 V-68" />
      <P d="M88,-68 V-82 L118,-112 M88,-82 L92,-70 M118,-112 V-88" />
      <P className="fine" d="M88,-88 L118,-112 M116,-88 h4" />
      <P className="solid" d="M4,-80 H32 V-77 H4 Z" />
      <P className="fine" d="M28,-68 L10,-77 M28,-68 V-77" />
      <Beacon x={54} y={-145} delay="0.2s" />
    </>
  )
}

export const structures: Record<IndustryId, { width: number; height: number; sea?: boolean; Drawing: () => ReactNode }> = {
  mining: { width: 128, height: 154, Drawing: Mining },
  ogc: { width: 138, height: 162, Drawing: OilGas },
  nuclear: { width: 138, height: 142, Drawing: Nuclear },
  'power-generation': { width: 116, height: 176, Drawing: PowerGeneration },
  'electric-td': { width: 100, height: 168, Drawing: Transmission },
  'ai-data-centers': { width: 134, height: 66, Drawing: DataCenter },
  manufacturing: { width: 124, height: 112, Drawing: Manufacturing },
  construction: { width: 114, height: 191, Drawing: Construction },
  aerospace: { width: 130, height: 96, Drawing: Aerospace },
  'pulp-paper': { width: 118, height: 144, Drawing: PulpPaper },
  renewable: { width: 120, height: 182, Drawing: Renewable },
  defense: { width: 134, height: 102, sea: true, Drawing: Defense },
  offshore: { width: 126, height: 150, sea: true, Drawing: Offshore },
}

/** Left to right: inland, along the grid, then out to sea. */
export const skylineOrder: IndustryId[] = [
  'mining', 'ogc', 'nuclear', 'power-generation', 'electric-td', 'ai-data-centers', 'manufacturing',
  'construction', 'aerospace', 'pulp-paper', 'renewable', 'defense', 'offshore',
]

export const DRAWING_TOP = 200
export const DRAWING_DEPTH = 32

/** Ground or sea level. `open` runs it on past the drawing, to the edge of a very wide screen. */
export function Ground({ width, sea, shore, open }: { width: number; sea?: boolean; shore?: boolean; open?: boolean }) {
  if (sea) {
    const start = shore ? 10 : 0
    // A whole number of waves, so neighbouring stretches of sea join up.
    const waves = Math.round((width - start) / 12)
    const half = (width - start) / waves / 2
    const swell = (y: number) => `M${start},${y} ${range(waves + (open ? 80 : 0)).map(() => `q${half / 2},-3.200 ${half},0 t${half},0`).join(' ')}`
    return (
      <>
        {shore && <path d="M0,0 H10 V32" />}
        <path className="static" d={swell(5)} />
        <path className="static fine swell" d={swell(13)} />
        <path className="static fine swell" style={{ animationDelay: '-2.5s', opacity: 0.35 }} d={swell(21)} />
      </>
    )
  }
  return (
    <>
      <path d={`M${open ? -1000 : 0},0 H${width}`} />
      <path className="static fine" style={{ opacity: 0.4 }} d={range(Math.floor(width / 42)).map((i) => `M${14 + i * 42},4 l-6,7 M${20 + i * 42},4 l-6,7 M${26 + i * 42},4 l-6,7`).join(' ')} />
    </>
  )
}

/** One drawing on its own ground line. Decorative: name it in the surrounding text. */
export function Structure({ industry, trace, ground = true, className = '', crop = 14 }: {
  industry: IndustryId
  trace?: boolean
  ground?: boolean
  className?: string
  /** Space kept below the ground line. */
  crop?: number
}) {
  const { width, height, sea, Drawing } = structures[industry]
  return (
    <svg aria-hidden="true" viewBox={`-6 ${-height} ${width + 12} ${height + crop}`} preserveAspectRatio="xMidYMax meet" className={`drawing ${trace ? 'drawing-trace' : ''} ${className}`}>
      <Drawing />
      {ground && <Ground width={width} sea={sea} />}
    </svg>
  )
}
