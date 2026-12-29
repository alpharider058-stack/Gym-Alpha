import type { Ref } from "react";

export interface SplashAthleteRefs {
  svg: Ref<SVGSVGElement>;
  leftBicep: Ref<SVGGElement>;
  rightBicep: Ref<SVGGElement>;
  bicepAura: Ref<SVGGElement>;
  leftForearm: Ref<SVGPathElement>;
  rightForearm: Ref<SVGPathElement>;
  leftHand: Ref<SVGGElement>;
  rightHand: Ref<SVGGElement>;
}

/**
 * Front-facing 3D-shaded anatomical athlete performing a double dumbbell bicep curl.
 * Grayscale ecorche musculature on pure black with electric-blue active biceps.
 * Forearms and dumbbells are driven with 3D foreshortening from IntroSplash.
 */
export function SplashAthlete({ refs }: { refs: SplashAthleteRefs }) {
  return (
    <svg ref={refs.svg} viewBox="0 0 320 440" className="h-full w-full" aria-hidden="true">
      <defs>
        {/* Top-lit 3D grayscale muscle volume gradients */}
        <radialGradient id="anat-head" cx="0.5" cy="0.28" r="0.65">
          <stop offset="0%" stopColor="#e8ecf2" />
          <stop offset="38%" stopColor="#9fa6b2" />
          <stop offset="75%" stopColor="#484d57" />
          <stop offset="100%" stopColor="#14161b" />
        </radialGradient>

        <linearGradient id="anat-torso" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#cfd4de" />
          <stop offset="35%" stopColor="#868d99" />
          <stop offset="75%" stopColor="#454a54" />
          <stop offset="100%" stopColor="#15171c" />
        </linearGradient>

        <radialGradient id="anat-pec-l" cx="0.58" cy="0.32" r="0.72">
          <stop offset="0%" stopColor="#e6eaf0" />
          <stop offset="40%" stopColor="#989fab" />
          <stop offset="78%" stopColor="#444953" />
          <stop offset="100%" stopColor="#15171c" />
        </radialGradient>

        <radialGradient id="anat-pec-r" cx="0.42" cy="0.32" r="0.72">
          <stop offset="0%" stopColor="#e6eaf0" />
          <stop offset="40%" stopColor="#989fab" />
          <stop offset="78%" stopColor="#444953" />
          <stop offset="100%" stopColor="#15171c" />
        </radialGradient>

        <radialGradient id="anat-delt-l" cx="0.55" cy="0.28" r="0.72">
          <stop offset="0%" stopColor="#f0f3f8" />
          <stop offset="36%" stopColor="#aeb5c2" />
          <stop offset="74%" stopColor="#4c515c" />
          <stop offset="100%" stopColor="#17191f" />
        </radialGradient>

        <radialGradient id="anat-delt-r" cx="0.45" cy="0.28" r="0.72">
          <stop offset="0%" stopColor="#f0f3f8" />
          <stop offset="36%" stopColor="#aeb5c2" />
          <stop offset="74%" stopColor="#4c515c" />
          <stop offset="100%" stopColor="#17191f" />
        </radialGradient>

        <radialGradient id="anat-ab" cx="0.5" cy="0.32" r="0.72">
          <stop offset="0%" stopColor="#dde2ea" />
          <stop offset="45%" stopColor="#8c93a0" />
          <stop offset="85%" stopColor="#3c4049" />
          <stop offset="100%" stopColor="#15171c" />
        </radialGradient>

        <linearGradient id="anat-quad" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#bfc5d0" />
          <stop offset="42%" stopColor="#7a808c" />
          <stop offset="82%" stopColor="#353942" />
          <stop offset="100%" stopColor="#090a0d" />
        </linearGradient>

        <linearGradient id="anat-forearm" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#dce0e8" />
          <stop offset="42%" stopColor="#949aa6" />
          <stop offset="82%" stopColor="#474c56" />
          <stop offset="100%" stopColor="#181a20" />
        </linearGradient>

        {/* Active electric cobalt blue biceps */}
        <radialGradient id="bicep-active" cx="0.5" cy="0.36" r="0.68">
          <stop offset="0%" stopColor="#8cc4ff" />
          <stop offset="28%" stopColor="#3b82f6" />
          <stop offset="68%" stopColor="#1d4ed8" />
          <stop offset="100%" stopColor="#0d215c" />
        </radialGradient>

        <radialGradient id="bicep-aura" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#2563eb" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
        </radialGradient>

        {/* Matte compression shorts */}
        <linearGradient id="shorts-grad" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#2a2d35" />
          <stop offset="45%" stopColor="#17191f" />
          <stop offset="100%" stopColor="#090a0d" />
        </linearGradient>

        {/* Iron dumbbell & chrome shaft */}
        <linearGradient id="bar-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e5e7eb" />
          <stop offset="45%" stopColor="#737985" />
          <stop offset="100%" stopColor="#1f232b" />
        </linearGradient>
        <linearGradient id="plate-iron" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#3e424c" />
          <stop offset="45%" stopColor="#1b1d23" />
          <stop offset="100%" stopColor="#08090c" />
        </linearGradient>

        <filter id="bicep-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Subtle blue ambient glow behind both active biceps */}
      <g ref={refs.bicepAura} opacity="0.55">
        <ellipse cx="94" cy="216" rx="34" ry="44" fill="url(#bicep-aura)" />
        <ellipse cx="226" cy="216" rx="34" ry="44" fill="url(#bicep-aura)" />
      </g>

      {/* ── QUADRICEPS & MATTE COMPRESSION SHORTS ── */}
      <g>
        {/* Left & right thighs */}
        <path
          d="M108 368 C104 394 106 418 110 440 L153 440 C155 418 156 394 154 370 Z"
          fill="url(#anat-quad)"
        />
        <path
          d="M166 370 C164 394 165 418 167 440 L210 440 C214 418 216 394 212 368 Z"
          fill="url(#anat-quad)"
        />
        {/* Quad muscle separations (rectus femoris / vastus) */}
        <path
          d="M126 378 C124 402 126 422 129 438 M142 382 C144 404 143 422 140 438 M194 378 C196 402 194 422 191 438 M178 382 C176 404 177 422 180 438"
          fill="none"
          stroke="#101216"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.78"
        />
        <path
          d="M134 384 L135 432 M186 384 L185 432"
          fill="none"
          stroke="#e6eaf0"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.26"
        />

        {/* Compression shorts */}
        <path
          d="M114 316 C142 324 178 324 206 316 C214 338 217 360 215 380 L165 382 L160 358 L155 382 L105 380 C103 360 106 338 114 316 Z"
          fill="url(#shorts-grad)"
          stroke="#252830"
          strokeWidth="1.2"
        />
        {/* Waistband */}
        <path
          d="M114 316 C142 324 178 324 206 316 L208 326 C178 334 142 334 112 326 Z"
          fill="#1f222a"
          stroke="#3b3f4a"
          strokeWidth="1"
        />
      </g>

      {/* ── TORSO: TRAPS, LATS, PECS, SERRATUS & 6-PACK ABS ── */}
      <g>
        {/* Broad V-taper torso base (traps -> lats -> waist) */}
        <path
          d="M140 112 C124 122 104 130 92 144 C92 178 102 216 112 248 C118 272 118 296 114 316 C142 324 178 324 206 316 C202 296 202 272 208 248 C218 216 228 178 228 144 C216 130 196 122 180 112 Z"
          fill="url(#anat-torso)"
        />

        {/* Upper trapezius slopes */}
        <path
          d="M142 112 C128 122 112 130 100 138 C118 142 136 140 152 134 Z"
          fill="url(#anat-delt-l)"
          opacity="0.82"
        />
        <path
          d="M178 112 C192 122 208 130 220 138 C202 142 184 140 168 134 Z"
          fill="url(#anat-delt-r)"
          opacity="0.82"
        />

        {/* Clavicle highlights */}
        <path
          d="M156 136 C140 135 122 138 108 144 M164 136 C180 135 198 138 212 144"
          fill="none"
          stroke="#edf0f5"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* Sculpted Pectoralis Major (Left & Right) */}
        <path
          d="M158 144 C138 142 112 146 104 166 C102 184 110 202 130 208 C144 211 154 206 158 198 Z"
          fill="url(#anat-pec-l)"
          stroke="#14161b"
          strokeWidth="1.7"
        />
        <path
          d="M162 144 C182 142 208 146 216 166 C218 184 210 202 190 208 C176 211 166 206 162 198 Z"
          fill="url(#anat-pec-r)"
          stroke="#14161b"
          strokeWidth="1.7"
        />
        {/* Pec muscle fiber striations */}
        <path
          d="M154 156 C138 158 122 162 110 170 M154 170 C138 172 122 176 112 184 M154 184 C138 186 124 190 116 196 M166 156 C182 158 198 162 210 170 M166 170 C182 172 198 176 208 184 M166 184 C182 186 196 190 204 196"
          fill="none"
          stroke="#14161b"
          strokeWidth="1.05"
          strokeLinecap="round"
          opacity="0.42"
        />
        {/* Pec upper specular ridges */}
        <path
          d="M148 152 C134 152 120 156 112 164 M172 152 C186 152 200 156 208 164"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.4"
        />

        {/* Sculpted Symmetrical 6-Pack Abs */}
        <g stroke="#14161b" strokeWidth="1.5">
          {/* Row 1 */}
          <path d="M136 214 C144 212 154 213 158 218 L158 236 C152 240 142 240 135 235 Z" fill="url(#anat-ab)" />
          <path d="M184 214 C176 212 166 213 162 218 L162 236 C168 240 178 240 185 235 Z" fill="url(#anat-ab)" />
          {/* Row 2 */}
          <path d="M136 242 C144 240 154 241 158 246 L158 264 C152 268 142 268 136 263 Z" fill="url(#anat-ab)" />
          <path d="M184 242 C176 240 166 241 162 246 L162 264 C168 268 178 268 184 263 Z" fill="url(#anat-ab)" />
          {/* Row 3 */}
          <path d="M138 270 C145 268 154 269 158 274 L158 292 C152 296 144 296 138 291 Z" fill="url(#anat-ab)" />
          <path d="M182 270 C175 268 166 269 162 274 L162 292 C168 296 176 296 182 291 Z" fill="url(#anat-ab)" />
          {/* Lower taper */}
          <path d="M140 296 C148 296 155 298 158 302 L158 318 C150 318 144 314 140 308 Z" fill="url(#anat-torso)" />
          <path d="M180 296 C172 296 165 298 162 302 L162 318 C170 318 176 314 180 308 Z" fill="url(#anat-torso)" />
        </g>

        {/* Serratus & external oblique contours */}
        <path
          d="M114 214 C122 218 128 224 132 232 M116 232 C124 238 130 244 133 252 M118 256 C125 270 130 288 134 312 M206 214 C198 218 192 224 188 232 M204 232 C196 238 190 244 187 252 M202 256 C195 270 190 288 186 312"
          fill="none"
          stroke="#121418"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.72"
        />
      </g>

      {/* ── NECK & FRONT-FACING SCULPTED ANATOMICAL HEAD ── */}
      <g>
        {/* Neck */}
        <path
          d="M142 96 L178 96 C178 112 182 124 186 134 C170 142 150 142 134 134 C138 124 142 112 142 96 Z"
          fill="url(#anat-torso)"
        />
        {/* Sternocleidomastoid V-muscles */}
        <path
          d="M146 102 C150 116 155 128 159 137 M174 102 C170 116 165 128 161 137"
          fill="none"
          stroke="#121418"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M148 106 L156 130 M172 106 L164 130"
          fill="none"
          stroke="#e8ecf2"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.3"
        />

        {/* Ears */}
        <path d="M132 58 C127 59 127 72 132 76" fill="url(#anat-torso)" stroke="#17191e" strokeWidth="1.2" />
        <path d="M188 58 C193 59 193 72 188 76" fill="url(#anat-torso)" stroke="#17191e" strokeWidth="1.2" />

        {/* Sculpted front-facing anatomical head (chin dead-center at x=160, y=104) */}
        <path
          d="M132 56 C132 30 144 18 160 18 C176 18 188 30 188 56 C188 72 184 86 175 96 C169 102 164 104 160 104 C156 104 151 102 145 96 C136 86 132 72 132 56 Z"
          fill="url(#anat-head)"
          stroke="#16181e"
          strokeWidth="1.4"
        />
        {/* Soft sculpted brow & orbital shadows */}
        <path
          d="M140 53 C146 50 153 51 157 54 C153 58 145 58 140 55 Z M180 53 C174 50 167 51 163 54 C167 58 175 58 180 55 Z"
          fill="#1f222a"
          opacity="0.62"
        />
        {/* Nose bridge & subtle shadow */}
        <path
          d="M160 53 L160 72 M156 73 C158 75 162 75 164 73"
          fill="none"
          stroke="#1b1e24"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Subtle cheekbones & mouth shadow */}
        <path
          d="M153 84 C157 86 163 86 167 84"
          fill="none"
          stroke="#1b1e24"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M138 72 C142 86 150 96 160 99 C170 96 178 86 182 72 C180 86 172 99 160 102 C148 99 140 86 138 72 Z"
          fill="#16181e"
          opacity="0.34"
        />
        {/* Forehead crown specular highlight */}
        <path
          d="M146 30 C154 25 166 25 174 30"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.38"
        />
      </g>

      {/* ── UPPER ARMS: DELTOIDS & ELECTRIC-BLUE ACTIVE BICEPS ── */}
      {/* LEFT UPPER ARM */}
      <g>
        {/* Outer tricep/brachialis edge */}
        <path
          d="M84 182 C76 206 78 232 86 252 L98 248 L98 186 Z"
          fill="url(#anat-torso)"
          stroke="#14161b"
          strokeWidth="1.4"
        />
        {/* Left Electric-Blue Bicep */}
        <g ref={refs.leftBicep} filter="url(#bicep-glow)" style={{ transformOrigin: "98px 216px" }}>
          <path
            d="M86 184 C96 178 110 184 114 202 C118 222 114 242 102 252 C92 256 84 248 82 232 C80 214 82 196 86 184 Z"
            fill="url(#bicep-active)"
            stroke="#1e3a8a"
            strokeWidth="1.5"
          />
          <path
            d="M98 190 C102 208 102 228 97 246 M90 198 C92 214 92 230 89 242"
            fill="none"
            stroke="#0d215c"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M100 196 C106 208 106 226 101 238"
            fill="none"
            stroke="#dbeafe"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />
        </g>
        {/* Left Deltoid Cap */}
        <path
          d="M108 140 C90 142 78 158 80 178 C82 192 94 196 108 192 C116 186 118 170 116 154 C114 146 112 142 108 140 Z"
          fill="url(#anat-delt-l)"
          stroke="#14161b"
          strokeWidth="1.6"
        />
        <path
          d="M96 148 C92 162 92 176 96 188"
          fill="none"
          stroke="#14161b"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d="M102 148 C92 152 86 162 86 174"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.45"
        />
      </g>

      {/* RIGHT UPPER ARM */}
      <g>
        {/* Outer tricep/brachialis edge */}
        <path
          d="M236 182 C244 206 242 232 234 252 L222 248 L222 186 Z"
          fill="url(#anat-torso)"
          stroke="#14161b"
          strokeWidth="1.4"
        />
        {/* Right Electric-Blue Bicep */}
        <g ref={refs.rightBicep} filter="url(#bicep-glow)" style={{ transformOrigin: "222px 216px" }}>
          <path
            d="M234 184 C224 178 210 184 206 202 C202 222 206 242 218 252 C228 256 236 248 238 232 C240 214 238 196 234 184 Z"
            fill="url(#bicep-active)"
            stroke="#1e3a8a"
            strokeWidth="1.5"
          />
          <path
            d="M222 190 C218 208 218 228 223 246 M230 198 C228 214 228 230 231 242"
            fill="none"
            stroke="#0d215c"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M220 196 C214 208 214 226 219 238"
            fill="none"
            stroke="#dbeafe"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />
        </g>
        {/* Right Deltoid Cap */}
        <path
          d="M212 140 C230 142 242 158 240 178 C238 192 226 196 212 192 C204 186 202 170 204 154 C206 146 208 142 212 140 Z"
          fill="url(#anat-delt-r)"
          stroke="#14161b"
          strokeWidth="1.6"
        />
        <path
          d="M224 148 C228 162 228 176 224 188"
          fill="none"
          stroke="#14161b"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d="M218 148 C228 152 234 162 234 174"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.45"
        />
      </g>

      {/* ── DYNAMIC 3D-PROJECTED FOREARMS & IRON DUMBBELLS ── */}
      {/* Left forearm path updated each frame by IntroSplash */}
      <path
        ref={refs.leftForearm}
        fill="url(#anat-forearm)"
        stroke="#14161b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Right forearm path updated each frame by IntroSplash */}
      <path
        ref={refs.rightForearm}
        fill="url(#anat-forearm)"
        stroke="#14161b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Left hand + iron dumbbell (centered at local 0,0; transformed each frame) */}
      <g ref={refs.leftHand}>
        <rect x="-34" y="-5" width="68" height="10" rx="4" fill="url(#bar-chrome)" stroke="#111318" strokeWidth="1" />
        {/* Outer & inner plates */}
        <rect x="-42" y="-20" width="10" height="40" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="-32" y="-24" width="10" height="48" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="22" y="-24" width="10" height="48" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="32" y="-20" width="10" height="40" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        {/* Plate specular edges */}
        <rect x="-30" y="-19" width="2.5" height="38" rx="1.2" fill="#ffffff" opacity="0.18" />
        <rect x="24" y="-19" width="2.5" height="38" rx="1.2" fill="#ffffff" opacity="0.18" />
        {/* Gripping fist */}
        <rect x="-13" y="-10" width="26" height="20" rx="8" fill="url(#anat-forearm)" stroke="#14161b" strokeWidth="1.6" />
        <path d="M-7 -9 L-7 9 M0 -10 L0 10 M7 -9 L7 9" stroke="#14161b" strokeWidth="1.3" opacity="0.72" />
      </g>

      {/* Right hand + iron dumbbell (centered at local 0,0; transformed each frame) */}
      <g ref={refs.rightHand}>
        <rect x="-34" y="-5" width="68" height="10" rx="4" fill="url(#bar-chrome)" stroke="#111318" strokeWidth="1" />
        <rect x="-42" y="-20" width="10" height="40" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="-32" y="-24" width="10" height="48" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="22" y="-24" width="10" height="48" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="32" y="-20" width="10" height="40" rx="3.5" fill="url(#plate-iron)" stroke="#4b515e" strokeWidth="1.2" />
        <rect x="-30" y="-19" width="2.5" height="38" rx="1.2" fill="#ffffff" opacity="0.18" />
        <rect x="24" y="-19" width="2.5" height="38" rx="1.2" fill="#ffffff" opacity="0.18" />
        {/* Gripping fist */}
        <rect x="-13" y="-10" width="26" height="20" rx="8" fill="url(#anat-forearm)" stroke="#14161b" strokeWidth="1.6" />
        <path d="M-7 -9 L-7 9 M0 -10 L0 10 M7 -9 L7 9" stroke="#14161b" strokeWidth="1.3" opacity="0.72" />
      </g>
    </svg>
  );
}
