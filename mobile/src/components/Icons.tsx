import type { ReactNode } from 'react'
import Svg, { Circle, Path } from 'react-native-svg'

type P = { size?: number; sw?: number; color?: string }

function I({ size = 20, sw = 2, color = '#F4F2EC', children }: P & { children: ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw}
      strokeLinecap="round" strokeLinejoin="round">{children}</Svg>
  )
}

export const Bookmark = ({ filled, ...p }: P & { filled?: boolean }) => (
  <I {...p}><Path d="M6 3h12v18l-6-4-6 4z" fill={filled ? (p.color ?? '#F4F2EC') : 'none'} /></I>
)
export const Home = (p: P) => <I {...p}><Path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z" /></I>
export const Spark = (p: P) => <I {...p}><Path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></I>
export const Versus = (p: P) => <I {...p}><Path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4" /></I>
export const Back = (p: P) => <I sw={2.2} size={18} {...p}><Path d="M19 12H5" /><Path d="m11 6-6 6 6 6" /></I>
export const Arrow = (p: P) => <I sw={2.5} {...p}><Path d="M5 12h14" /><Path d="m13 6 6 6-6 6" /></I>
export const Search = (p: P) => <I size={18} {...p}><Circle cx="11" cy="11" r="7" /><Path d="m20 20-3.5-3.5" /></I>
export const Spin = (p: P) => <I size={14} {...p}><Path d="M21 12a9 9 0 1 1-3-6.7" /><Path d="M21 3v6h-6" /></I>
export const Pencil = (p: P) => <I size={14} {...p}><Path d="M4 20h4L19 9l-4-4L4 16z" /></I>
export const Share = (p: P) => <I size={18} {...p}><Path d="M12 3v13" /><Path d="m7 8 5-5 5 5" /><Path d="M5 14v6h14v-6" /></I>
export const Swap = (p: P) => <I size={18} {...p}><Path d="M4 8h14l-4-4M20 16H6l4 4" /></I>
export const Plus = (p: P) => <I size={22} {...p}><Path d="M12 5v14M5 12h14" /></I>
export const Check = (p: P) => <I sw={2.5} {...p}><Path d="m5 12 5 5 9-10" /></I>
export const Warn = (p: P) => <I sw={2.5} {...p}><Path d="M12 4 2.5 20h19z" /><Path d="M12 10v4M12 17v.5" /></I>
export const Info = (p: P) => <I size={18} sw={2.2} {...p}><Circle cx="12" cy="12" r="9" /><Path d="M12 8v5M12 16.5v.5" /></I>
export const Close = (p: P) => <I size={18} {...p}><Path d="M6 6l12 12M18 6 6 18" /></I>
export const External = (p: P) => <I size={14} {...p}><Path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" /></I>
