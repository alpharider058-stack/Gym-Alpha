import type { Ref } from "react";

const SKIN = "url(#ath-skin)";
const LINE = { fill: "none", stroke: "#7a3f22", strokeWidth: 2.2, strokeLinecap: "round" as const, opacity: 0.75 };
const LIGHT = { fill: "none", stroke: "#ffd9b8", strokeWidth: 4, strokeLinecap: "round" as const, opacity: 0.35 };

/** Side-view athlete curling a dumbbell. The forearm pivots on the elbow (162, 262). */
export function SplashAthlete({ sweatRef }: { sweatRef: Ref<SVGCircleElement> }) {
  return (
    <svg viewBox="0 0 320 440" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ath-skin" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b488" />
          <stop offset="0.55" stopColor="#cf8658" />
          <stop offset="1" stopColor="#8f5030" />
        </linearGradient>
        <linearGradient id="ath-cloth" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3d46" />
          <stop offset="1" stopColor="#141519" />
        </linearGradient>
      </defs>

      {/* shorts */}
      <path d="M96 330 C130 342 176 340 204 326 C214 364 218 404 216 440 L84 440 C82 398 86 362 96 330Z" fill="url(#ath-cloth)" />
      <path d="M97 332 C130 345 176 343 204 328" fill="none" stroke="#0a84ff" strokeWidth="7" />
      {/* torso: traps, back, chest, abs */}
      <path d="M140 112 C118 128 84 134 68 164 C54 196 74 250 90 284 C98 302 98 318 96 330 C130 342 176 340 204 326 C202 300 210 278 214 256 C218 236 240 224 240 196 C238 164 214 146 190 138 C182 132 180 120 180 108 Z" fill={SKIN} />
      <path d="M238 204 C222 228 198 232 176 222 M206 250 C196 254 188 254 180 251 M208 276 C198 281 190 281 182 278 M205 301 C197 306 190 306 184 304 M172 250 C176 280 176 306 172 328 M108 176 C98 206 104 246 120 284" {...LINE} />
      {/* tank strap */}
      <path d="M178 134 C204 160 226 186 239 202 C236 222 220 230 212 258 C208 282 201 302 204 327 C176 340 130 342 96 330 C99 306 94 290 88 278 C112 250 146 210 150 130 Z" fill="url(#ath-cloth)" opacity="0.93" />
      {/* neck and head */}
      <path d="M142 116 C146 100 146 90 142 76 L184 80 C178 100 182 122 192 138 C176 146 156 138 142 116Z" fill={SKIN} />
      <path d="M140 70 C134 34 160 16 184 20 C204 23 214 40 212 58 L222 76 C223 80 218 82 213 82 L213 92 C215 96 210 98 211 101 C212 112 206 118 195 117 C178 116 164 108 156 98 C146 92 142 82 140 70Z" fill={SKIN} />
      <path d="M140 72 C128 40 148 12 182 14 C206 15 219 28 216 48 C206 38 196 38 186 40 C186 50 178 56 170 58 L166 76 C160 66 150 66 152 80 C146 80 142 78 140 72Z" fill="#1d1512" />
      <path d="M192 56 L207 55" {...LINE} strokeWidth={4} stroke="#1d1512" opacity={1} />
      <circle cx="201" cy="64" r="2.6" fill="#1d1512" />
      <path d="M200 99 L210 98 M160 74 C154 70 152 80 160 86 M158 98 C166 118 174 128 184 134" {...LINE} />

      {/* upper arm: delt, bicep, tricep */}
      <path d="M112 150 C140 122 184 136 190 172 C193 188 184 196 188 208 C204 224 198 250 180 264 C174 276 158 280 148 272 C138 262 138 248 132 236 C118 222 104 208 106 186 C106 172 106 160 112 150Z" fill={SKIN} stroke="#8f5030" strokeWidth="2" />
      <path d="M116 190 C136 204 164 204 186 184 M188 210 C174 220 164 238 160 256 M134 208 C146 224 146 244 150 258" {...LINE} />
      <path d="M128 152 C146 138 168 142 178 158 M188 222 C192 234 188 244 182 250" {...LIGHT} />

      {/* forearm + dumbbell */}
      <g className="ath-curl">
        <path d="M142 250 C150 236 178 238 188 256 C198 284 190 306 176 332 L173 350 L150 350 L148 330 C138 306 134 270 142 250Z" fill={SKIN} stroke="#8f5030" strokeWidth="2" />
        <path d="M172 262 C176 288 170 308 164 340 M152 268 C150 288 154 304 158 320" {...LINE} />
        <rect x="118" y="355" width="86" height="11" rx="5" fill="#b9bec9" />
        {[106, 190].map((x) => (
          <g key={x}>
            <rect x={x} y="332" width="24" height="56" rx="9" fill="#2b2e36" stroke="#8b909c" strokeWidth="2" />
            <rect x={x + 5} y="338" width="5" height="44" rx="2.5" fill="#fff" opacity="0.18" />
          </g>
        ))}
        <path d="M146 348 C148 340 172 340 178 350 C184 360 180 376 168 378 L154 376 C146 372 142 358 146 348Z" fill={SKIN} stroke="#8f5030" strokeWidth="2" />
        <path d="M152 357 L177 357 M152 367 L175 367" {...LINE} />
      </g>

      {/* sweat on the brow; the splash measures this point to launch the drop */}
      <circle ref={sweatRef} className="ath-sweat" cx="217" cy="58" r="6" fill="#8fd0ff" />
      <circle cx="152" cy="92" r="3" fill="#bfe4ff" opacity="0.8" />
      <circle cx="124" cy="168" r="3" fill="#bfe4ff" opacity="0.7" />
    </svg>
  );
}
