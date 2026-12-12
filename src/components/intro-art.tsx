import { View } from "react-native";
import Svg, {
  Circle,
  Ellipse,
  Path,
  Polygon,
  Polyline,
  Rect,
} from "react-native-svg";

import { Text } from "@/components/text";
import { useTheme } from "@/lib/theme";

export type IntroArtKind =
  "welcome" | "habits" | "training" | "focus" | "progress" | "notify";

const ICON_BG = "#1F4E79";

function ring(cx: number, cy: number, r: number, progress: number) {
  const circ = 2 * Math.PI * r;
  return {
    cx,
    cy,
    r,
    strokeDasharray: `${circ * progress} ${circ}`,
    transform: `rotate(-90 ${cx} ${cy})`,
  };
}

export function IntroArt({ kind, size }: { kind: IntroArtKind; size: number }) {
  const { c } = useTheme();
  const height = (size * 220) / 300;
  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="0 0 300 220">
        <Ellipse
          cx={150}
          cy={115}
          rx={128}
          ry={96}
          fill={c.accentSoft}
          opacity={0.8}
        />
        {kind === "welcome" ? (
          <>
            <Rect
              x={90}
              y={50}
              width={120}
              height={120}
              rx={27}
              fill={ICON_BG}
            />
            <Polygon points="106,156 150,86 194,156" fill="#8FB8DE" />
            <Polygon
              points="150,86 138,105 146,102 152,109 161,104"
              fill="#FFFFFF"
            />
            <Polyline
              points="118,156 136,134 148,142 170,114"
              fill="none"
              stroke="#F2C14E"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Polygon
              points="177.4,104.6 175.5,118.3 164.5,109.7"
              fill="#F2C14E"
            />
          </>
        ) : null}
        {kind === "habits" ? (
          <>
            <Rect
              x={60}
              y={44}
              width={170}
              height={136}
              rx={16}
              fill={c.surface}
            />
            {[76, 112, 148].map((y, i) => (
              <Circle
                key={y}
                cx={84}
                cy={y}
                r={10}
                fill={i < 2 ? c.success : "none"}
                stroke={i < 2 ? c.success : c.textFaint}
                strokeWidth={2}
              />
            ))}
            <Path
              d="M79 76 L83 80 L90 72 M79 112 L83 116 L90 108"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Rect
              x={104}
              y={71}
              width={98}
              height={10}
              rx={5}
              fill={c.surfaceAlt}
            />
            <Rect
              x={104}
              y={107}
              width={76}
              height={10}
              rx={5}
              fill={c.surfaceAlt}
            />
            <Rect
              x={104}
              y={143}
              width={88}
              height={10}
              rx={5}
              fill={c.surfaceAlt}
            />
            <Circle cx={232} cy={48} r={24} fill={c.warningSoft} />
            <Path
              d="M232 30 C241 41 245 48 242 57 C239 66 225 66 222 57 C220 49 225 44 227 38 C229 44 233 46 232 30 Z"
              fill="#F2994A"
            />
          </>
        ) : null}
        {kind === "training" ? (
          <>
            <Polygon
              points="130,190 200,100 270,190"
              fill={c.info}
              opacity={0.7}
            />
            <Polygon
              points="40,190 120,68 200,190"
              fill={c.ski}
              opacity={0.9}
            />
            <Polygon
              points="120,68 105,91 115,87 122,95 133,88"
              fill="#FFFFFF"
            />
            <Polyline
              points="70,190 95,160 110,168 135,126"
              fill="none"
              stroke={c.warning}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray="2 10"
            />
            <Circle cx={135} cy={126} r={8} fill={c.training} />
            <Rect x={202} y={44} width={9} height={28} rx={3} fill={c.text} />
            <Rect x={243} y={44} width={9} height={28} rx={3} fill={c.text} />
            <Rect x={210} y={55} width={34} height={6} rx={3} fill={c.text} />
          </>
        ) : null}
        {kind === "focus" ? (
          <>
            <Path
              d="M28 188 C68 174 108 202 150 188 C192 174 232 202 272 188 L272 206 L28 206 Z"
              fill={c.learn}
              opacity={0.3}
            />
            <Path
              d="M40 200 C76 190 112 210 150 200 C188 190 224 210 260 200 L260 210 L40 210 Z"
              fill={c.learn}
              opacity={0.5}
            />
            <Circle cx={150} cy={104} r={60} fill={c.surface} />
            <Circle
              cx={150}
              cy={104}
              r={60}
              fill="none"
              stroke={c.surfaceAlt}
              strokeWidth={12}
            />
            <Circle
              {...ring(150, 104, 60, 0.7)}
              fill="none"
              stroke={c.accent}
              strokeWidth={12}
              strokeLinecap="round"
            />
          </>
        ) : null}
        {kind === "progress" ? (
          <>
            {[90, 150, 210].map((x) => (
              <Circle
                key={x}
                cx={x}
                cy={52}
                r={17}
                fill="none"
                stroke={c.surfaceAlt}
                strokeWidth={5}
              />
            ))}
            {[
              { x: 90, p: 0.3, col: c.danger },
              { x: 150, p: 0.6, col: c.warning },
              { x: 210, p: 1, col: c.success },
            ].map((d) => (
              <Circle
                key={d.x}
                {...ring(d.x, 52, 17, d.p)}
                fill="none"
                stroke={d.col}
                strokeWidth={5}
                strokeLinecap="round"
              />
            ))}
            {[
              { h: 34, col: c.danger },
              { h: 52, col: c.warning },
              { h: 66, col: c.warning },
              { h: 86, col: c.success },
              { h: 104, col: c.success },
            ].map((b, i) => (
              <Rect
                key={i}
                x={78 + i * 30}
                y={190 - b.h}
                width={20}
                height={b.h}
                rx={6}
                fill={b.col}
              />
            ))}
            <Rect
              x={66}
              y={190}
              width={168}
              height={4}
              rx={2}
              fill={c.textFaint}
              opacity={0.5}
            />
          </>
        ) : null}
        {kind === "notify" ? (
          <>
            <Path
              d="M150 56 C126 56 112 74 112 98 L112 128 L98 146 L202 146 L188 128 L188 98 C188 74 174 56 150 56 Z"
              fill={c.accent}
            />
            <Circle cx={150} cy={156} r={10} fill={c.accent} />
            <Circle cx={188} cy={64} r={14} fill={c.danger} />
            <Rect
              x={26}
              y={160}
              width={104}
              height={36}
              rx={10}
              fill={c.surface}
            />
            <Rect
              x={38}
              y={170}
              width={64}
              height={6}
              rx={3}
              fill={c.surfaceAlt}
            />
            <Rect
              x={38}
              y={182}
              width={44}
              height={6}
              rx={3}
              fill={c.surfaceAlt}
            />
          </>
        ) : null}
      </Svg>
      {kind === "focus" ? (
        <Text
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: (height * 104) / 220 - size * 0.06,
            textAlign: "center",
            fontSize: size * 0.09,
            fontWeight: "700",
            color: c.text,
            fontVariant: ["tabular-nums"],
          }}
        >
          25:00
        </Text>
      ) : null}
    </View>
  );
}
