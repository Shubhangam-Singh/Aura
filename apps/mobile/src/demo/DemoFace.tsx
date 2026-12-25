import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Simple drawn people for the demo. Nobody real: every part is picked from these lists by number. */
const SKIN = ['#8D5A3B', '#B97C52', '#D9A06F', '#A66A44', '#C68D5E', '#7A4A2F'];
const HAIR = ['#1B1412', '#2B1B15', '#3A241B', '#141414'];
const TOP = ['#E9604F', '#35B7B1', '#D9A441', '#4F6D8E', '#8FBF6A', '#C9833F', '#F4EDE4', '#5E9E6E'];
const WALL: [string, string][] = [['#4A2F25', '#2A1C18'], ['#24433F', '#172624'], ['#4C3A1E', '#241C12'], ['#33363F', '#1C1D22'], ['#4B2B2B', '#241616']];

const pick = <T,>(list: readonly T[], n: number) => list[n % list.length]!;

export function DemoFace({ n }: { n: number }) {
  const skin = pick(SKIN, n * 5 + 1);
  const hair = pick(HAIR, n);
  const top = pick(TOP, n * 3 + 1);
  const [light, dark] = pick(WALL, n);
  const style = n % 6;
  const id = `wall${n}`;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      <Rect width="300" height="400" fill={`url(#${id})`} />
      <Circle cx={n % 2 ? 40 : 262} cy="70" r="58" fill="#FFB22E" opacity="0.14" />
      {/* Hair that falls behind the shoulders */}
      {style === 0 ? <Path d="M82 170C76 70 224 70 218 170L230 318C200 330 100 330 70 318Z" fill={hair} /> : null}
      {style === 3 ? <Path d="M86 165C80 78 220 78 214 165C222 210 214 246 206 262L94 262C86 246 78 210 86 165Z" fill={hair} /> : null}
      {style === 5 ? <Circle cx="150" cy="82" r="30" fill={hair} /> : null}
      {/* Shoulders, neck, head */}
      <Path d="M18 400C22 316 86 296 150 296C214 296 278 316 282 400Z" fill={top} />
      <Path d="M122 238H178V292C178 316 122 316 122 292Z" fill={skin} />
      <Path d="M122 262C138 280 162 280 178 262V276C162 294 138 294 122 276Z" fill="#000" opacity="0.14" />
      <Ellipse cx="92" cy="186" rx="11" ry="16" fill={skin} />
      <Ellipse cx="208" cy="186" rx="11" ry="16" fill={skin} />
      <Path d="M92 170C92 112 208 112 208 170C208 236 184 266 150 266C116 266 92 236 92 170Z" fill={skin} />
      {/* Hair in front */}
      {style === 0 ? <Path d="M90 176C88 108 128 96 152 98C192 98 214 124 210 176C200 150 180 138 150 128C130 146 104 152 90 176Z" fill={hair} /> : null}
      {style === 1 ? <Path d="M90 164C84 108 118 88 154 90C196 90 216 118 210 164C202 142 194 134 178 132C150 136 118 134 104 138C96 146 92 154 90 164Z" fill={hair} /> : null}
      {style === 2 ? <G fill={hair}>{[98, 118, 140, 162, 184, 202].map((x, i) => <Circle key={x} cx={x} cy={i % 5 === 0 ? 134 : 112} r="22" />)}</G> : null}
      {style === 3 ? <Path d="M90 172C88 108 126 94 150 96C190 96 212 122 210 172C196 150 184 142 172 130C146 146 112 150 90 172Z" fill={hair} /> : null}
      {style === 4 ? <Path d="M92 158C90 112 124 98 150 98C186 98 210 114 208 158C200 140 190 134 150 134C110 134 100 142 92 158Z" fill={hair} /> : null}
      {style === 5 ? <Path d="M91 168C90 110 124 98 150 98C184 98 210 112 209 168C196 138 178 128 150 128C122 128 104 138 91 168Z" fill={hair} /> : null}
      {/* Face */}
      <G stroke={hair} strokeWidth="5" strokeLinecap="round" fill="none">
        <Path d="M114 166C120 161 130 161 136 165" />
        <Path d="M164 165C170 161 180 161 186 166" />
      </G>
      <Circle cx="126" cy="184" r="5.5" fill="#1B1412" />
      <Circle cx="174" cy="184" r="5.5" fill="#1B1412" />
      <Path d="M150 188C146 202 144 208 152 210" stroke="#000" strokeOpacity="0.25" strokeWidth="4" strokeLinecap="round" fill="none" />
      <Path d={n % 3 === 0 ? 'M126 226C138 244 162 244 174 226Z' : 'M130 228C140 238 160 238 170 228'} stroke={n % 3 === 0 ? 'none' : '#5B2A20'} strokeWidth="5"
        strokeLinecap="round" fill={n % 3 === 0 ? '#F4EDE4' : 'none'} />
      {(style === 1 || style === 4) && n % 4 !== 0 ? <Path d="M96 206C102 256 132 270 150 270C168 270 198 256 204 206C198 236 178 246 150 246C122 246 102 236 96 206Z" fill={hair} opacity="0.85" /> : null}
      {n % 5 === 2 ? (
        <G stroke="#F4EDE4" strokeWidth="4" fill="none">
          <Circle cx="126" cy="184" r="19" />
          <Circle cx="174" cy="184" r="19" />
          <Path d="M145 182C148 179 152 179 155 182" />
        </G>
      ) : null}
      {n % 4 === 3 ? <Path d="M126 300C136 318 164 318 174 300" stroke="#FFB22E" strokeWidth="4" fill="none" /> : null}
    </Svg>
  );
}
