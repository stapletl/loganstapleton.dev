import { type AnimationEvent, type CSSProperties, useEffect, useRef, useState } from "react";

/** The strokes of each kana in the order in which they are written: the shape, and how long the pen takes for it (in ms). */
const KANA: [d: string, takes: number][][] = [
  // あ
  [
    ["M52 64C74 65 102 61 128 54", 650],
    ["M88 34C83 72 83 114 95 148", 800],
    ["M116 76C108 108 82 148 61 148C44 148 44 126 62 109C84 89 122 83 142 100C164 119 152 153 110 163", 1750],
  ],
  // い
  [
    ["M46 58C43 92 50 126 66 142C76 151 81 140 86 122", 1100],
    ["M130 66C146 79 157 98 159 122", 700],
  ],
  // う
  [
    ["M80 36C92 42 106 45 121 45", 550],
    ["M57 87C80 80 98 71 114 71C133 71 143 85 141 105C138 134 118 155 88 168", 1450],
  ],
  // え
  [
    ["M82 34C94 40 107 43 121 43", 550],
    ["M56 80C80 79 104 74 129 67C104 98 76 130 47 160C68 138 84 116 98 115C111 114 107 131 111 145C115 161 134 160 159 155", 2100],
  ],
  // お
  [
    ["M44 70C66 70 88 66 108 59", 650],
    ["M76 36C78 72 73 112 75 146C75 163 63 158 51 148C36 134 64 107 101 100C134 95 156 109 154 131C152 151 132 161 108 163", 2100],
    ["M132 50C146 55 157 63 165 75", 550],
  ],
];
/** Before the first stroke, and while the pen is lifted between two (in ms). */
const LIFT = 280;
/** How long a kana can be looked at once it is written. */
const LOOK = 1100;

/** The first five hiragana on practice paper: pale lines, inked stroke by stroke, one kana after the other and then from the start. */
export function Kana() {
  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  /** Without scripts, あ is written once and stays. */
  const [live, setLive] = useState(false);
  const [seen, setSeen] = useState(true);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    setLive(true);
    // Not while only its edge can be seen, below the other drawing.
    const watch = new IntersectionObserver(([{ intersectionRatio }]) => setSeen(intersectionRatio >= 0.5), { threshold: 0.5 });
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  let done = 0;
  const strokes = KANA[now].map(([d, takes]) => {
    const at = done + LIFT;
    done = at + takes;
    return { d, at, takes };
  });
  // The styles time everything, so that a pause holds all of it. The last thing that a kana does is to leave (styles.css).
  const turn = ({ animationName }: AnimationEvent) => animationName === "leave" && setNow((now + 1) % KANA.length);
  return (
    <div ref={box} className="sheet strokes" data-live={live || undefined} data-paused={paused || !seen || undefined}>
      <svg viewBox="0 0 200 200" strokeWidth="8" aria-hidden="true">
        <path className="guide" strokeWidth="1" d="M100 0V200M0 100H200" />
        <g key={now} className="kana" style={{ "--done": `${done + LOOK}ms` } as CSSProperties} onAnimationEnd={turn}>
          <g className="pale">
            {strokes.map(({ d }) => (
              <path key={d} d={d} />
            ))}
          </g>
          <g className="ink">
            {strokes.map(({ d, at, takes }) => (
              <path key={d} d={d} pathLength={1} style={{ animationDelay: `${at}ms`, animationDuration: `${takes}ms` }} />
            ))}
          </g>
        </g>
      </svg>
      <button type="button" className="corner" aria-label={paused ? "Play the writing" : "Pause the writing"} onClick={() => setPaused(!paused)}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d={paused ? "M6 4L15.5 10L6 16Z" : "M7 4.5V15.5M13 4.5V15.5"} />
        </svg>
      </button>
    </div>
  );
}
