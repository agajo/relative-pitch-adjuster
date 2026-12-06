import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import timeline from './timeline.json';

const FONT = 'Inter, "Noto Color Emoji", sans-serif';
const BG = '#0b0d17';
const GRAD = 'linear-gradient(90deg, #22d3ee 0%, #60a5fa 50%, #c084fc 100%)';
const DO_RED = '#ef4444';
const MI_YELLOW = '#eab308';
const sec = (s: number) => Math.round(s * timeline.fps);

// Same curve as make_audio.py, so the numbers on screen match what you hear.
const centsAt = (t: number) => {
  const keys = timeline.miCents as [number, number][];
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, c0] = keys[i];
    const [t1, c1] = keys[i + 1];
    if (t >= t0 && t <= t1) {
      let x = (t - t0) / (t1 - t0);
      x = x * x * (3 - 2 * x);
      return c0 + (c1 - c0) * x;
    }
  }
  return keys[keys.length - 1][1];
};

const grade = (c: number) => {
  const a = Math.abs(c);
  if (a <= 5) return { color: '#22c55e', label: 'Perfect' };
  if (a <= 15) return { color: '#facc15', label: 'Close' };
  if (a <= 30) return { color: '#fb923c', label: 'Off' };
  return { color: '#ef4444', label: 'Way off' };
};

const fadeInUp = (frame: number, start: number, fps: number) => {
  const s = spring({ frame: frame - start, fps, config: { damping: 200 } });
  return { opacity: s, transform: `translateY(${(1 - s) * 40}px)` };
};

const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 60) * 60;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 700px at ${300 + drift}px 380px, rgba(34,211,238,0.18), transparent 70%),
            radial-gradient(900px 800px at ${800 - drift}px 1500px, rgba(192,132,252,0.20), transparent 70%)`,
        }}
      />
    </AbsoluteFill>
  );
};

const Brand: React.FC = () => (
  <div style={{ position: 'absolute', top: 120, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22 }}>
    <div style={{ width: 72, height: 72, borderRadius: 20, background: GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 32 32" width={44} height={44}>
        <path d="M4 22c3-6 5-12 8-12s4 12 8 12 5-8 8-14" fill="none" stroke="#0b0d17" strokeWidth={3.4} strokeLinecap="round" />
      </svg>
    </div>
    <span style={{ fontSize: 44, fontWeight: 700, color: 'white' }}>Relative Pitch Adjuster</span>
  </div>
);

const Pill: React.FC<{ label: string; color: string; glow?: number; size?: number }> = ({ label, color, glow = 0, size = 1 }) => (
  <div
    style={{
      width: 300 * size,
      height: 150 * size,
      borderRadius: 44 * size,
      background: color,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 84 * size,
      fontWeight: 800,
      color: 'white',
      boxShadow: `0 0 ${20 + glow * 90}px ${glow * 30}px ${color}${glow > 0 ? 'aa' : '44'}`,
    }}
  >
    {label}
  </div>
);

// Scene 1: the hook.
const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 80, textAlign: 'center' }}>
      <div style={{ ...fadeInUp(frame, 0, fps), fontSize: 46, fontWeight: 700, letterSpacing: 6, color: '#22d3ee' }}>🎻 STRINGS · 🎤 CHOIR</div>
      <div style={{ ...fadeInUp(frame, 6, fps), fontSize: 120, fontWeight: 800, color: 'white', lineHeight: 1.05, marginTop: 40 }}>
        No frets.
        <br />
        No tuner.
      </div>
      <div style={{ ...fadeInUp(frame, 22, fps), fontSize: 120, fontWeight: 800, lineHeight: 1.05, marginTop: 20, backgroundImage: GRAD, WebkitBackgroundClip: 'text', color: 'transparent' }}>
        Just your ear.
      </div>
    </AbsoluteFill>
  );
};

// Scene 2: hear the reference Do.
const HearDo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = sec(timeline.doNote.start) - sec(2.6);
  const end = sec(timeline.doNote.end) - sec(2.6);
  const playing = frame >= start && frame < end;
  const glow = playing ? 0.6 + 0.4 * Math.sin((frame - start) / 3) : 0;
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
      <Step n={1} text="Hear Do" frame={frame} fps={fps} />
      <div style={{ ...fadeInUp(frame, 4, fps), marginTop: 80 }}>
        <Pill label="Do" color={DO_RED} glow={glow} size={1.4} />
      </div>
      <div style={{ ...fadeInUp(frame, 10, fps), marginTop: 70, fontSize: 64, color: '#cbd5e1', opacity: playing ? 1 : 0.5 }}>
        🔊 {playing ? 'listen…' : ''}
      </div>
    </AbsoluteFill>
  );
};

const Step: React.FC<{ n: number; text: string; frame: number; fps: number }> = ({ n, text, frame, fps }) => (
  <div style={{ ...fadeInUp(frame, 0, fps), display: 'flex', alignItems: 'center', gap: 28 }}>
    <div style={{ width: 96, height: 96, borderRadius: 48, background: GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56, fontWeight: 800, color: BG }}>{n}</div>
    <div style={{ fontSize: 84, fontWeight: 800, color: 'white' }}>{text}</div>
  </div>
);

// A vertical tuning wheel whose ticks scroll with the cents.
const Wheel: React.FC<{ cents: number }> = ({ cents }) => {
  const ticks = [];
  for (let c = -100; c <= 100; c += 5) {
    const y = 260 + (c - cents) * -5;
    if (y < -20 || y > 540) continue;
    const major = c % 25 === 0;
    ticks.push(
      <div key={c} style={{ position: 'absolute', left: major ? 30 : 60, right: major ? 30 : 60, top: y, height: major ? 6 : 3, background: c === 0 ? '#22c55e' : 'rgba(255,255,255,0.35)', borderRadius: 3 }} />,
    );
  }
  return (
    <div style={{ position: 'relative', width: 220, height: 520, borderRadius: 40, overflow: 'hidden', background: 'linear-gradient(180deg, #11142a, #1e2340 50%, #11142a)', border: '3px solid rgba(255,255,255,0.12)' }}>
      {ticks}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 254, height: 18, border: '4px solid #22d3ee', borderLeft: 'none', borderRight: 'none', opacity: 0.9 }} />
    </div>
  );
};

// Scene 3: tune Mi by ear and watch the cents.
const TuneMi: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = 5.0 + frame / fps;
  const playing = t >= timeline.miNote.start && t < timeline.miNote.end;
  const cents = centsAt(t);
  const shown = Math.round(cents);
  const g = grade(cents);
  const locked = t >= 9.2;
  const pop = spring({ frame: frame - sec(9.2 - 5.0), fps, config: { damping: 9 } });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
      <Step n={2} text="Tune Mi by ear" frame={frame} fps={fps} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 70, marginTop: 80, ...fadeInUp(frame, 4, fps) }}>
        <Pill label="Mi" color={MI_YELLOW} glow={playing ? 0.35 : 0} />
        <Wheel cents={cents} />
      </div>
      <div style={{ marginTop: 70, display: 'flex', alignItems: 'baseline', gap: 24, ...fadeInUp(frame, 8, fps) }}>
        <span style={{ fontSize: 150, fontWeight: 800, color: g.color, fontVariantNumeric: 'tabular-nums' }}>
          {shown > 0 ? '+' : ''}
          {shown}¢
        </span>
        <span style={{ fontSize: 56, color: '#94a3b8' }}>{shown < 0 ? 'flat' : shown > 0 ? 'sharp' : ''}</span>
      </div>
      <div style={{ height: 120, marginTop: 10 }}>
        {locked ? (
          <div style={{ fontSize: 80, fontWeight: 800, color: '#22c55e', transform: `scale(${pop})` }}>🟩 Perfect!</div>
        ) : (
          <div style={{ fontSize: 50, color: '#94a3b8' }}>{playing ? 'drag until it sounds right' : ''}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};

// Scene 4: today's result grid, like the share card.
const GRID = ['#22c55e', '#22c55e', '#facc15', '#22c55e', '#fb923c', '#22c55e', '#facc15', '#22c55e', '#22c55e', '#22c55e', '#facc15', '#22c55e', '#22c55e', '#22c55e', '#22c55e'];
const Result: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const avg = Math.round(interpolate(frame, [10, 50], [60, 7], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }));
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
      <Step n={3} text="See your cents" frame={frame} fps={fps} />
      <div style={{ ...fadeInUp(frame, 4, fps), marginTop: 60, padding: '60px 90px', borderRadius: 60, background: 'linear-gradient(160deg, #2a2560, #111427 60%)', border: '2px solid rgba(255,255,255,0.12)', textAlign: 'center' }}>
        <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: 6, color: '#22d3ee' }}>DAILY CHALLENGE</div>
        <div style={{ fontSize: 76, fontWeight: 800, color: 'white', marginTop: 16 }}>
          {avg}¢ <span style={{ fontSize: 48, fontWeight: 500, color: '#cbd5e1' }}>average error</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 110px)', gap: 20, justifyContent: 'center', marginTop: 40 }}>
          {GRID.map((c, i) => {
            const s = spring({ frame: frame - 8 - i * 2, fps, config: { damping: 12 } });
            return <div key={i} style={{ width: 110, height: 110, borderRadius: 22, background: c, transform: `scale(${s})` }} />;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Scene 5: call to action.
const Cta: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 70 }}>
      <div style={{ ...fadeInUp(frame, 0, fps), fontSize: 104, fontWeight: 800, color: 'white', lineHeight: 1.08 }}>
        Can you hit
        <br />
        <span style={{ backgroundImage: GRAD, WebkitBackgroundClip: 'text', color: 'transparent' }}>all green?</span>
      </div>
      <div style={{ ...fadeInUp(frame, 10, fps), fontSize: 56, color: '#cbd5e1', marginTop: 50, lineHeight: 1.35 }}>
        New 5-round challenge every day.
        <br />
        Free, in your browser.
      </div>
      <div style={{ ...fadeInUp(frame, 20, fps), marginTop: 70, padding: '34px 50px', borderRadius: 999, background: GRAD, fontSize: 46, whiteSpace: 'nowrap', fontWeight: 800, color: BG }}>
        relative-pitch-adjuster.vercel.app
      </div>
      <div style={{ ...fadeInUp(frame, 28, fps), fontSize: 44, color: '#94a3b8', marginTop: 40 }}>Search “Relative Pitch Adjuster”</div>
    </AbsoluteFill>
  );
};

export const Promo: React.FC = () => (
  <AbsoluteFill style={{ fontFamily: FONT }}>
    <Background />
    <Brand />
    <Audio src={staticFile('audio.wav')} />
    <Sequence from={0} durationInFrames={sec(2.6)}><Hook /></Sequence>
    <Sequence from={sec(2.6)} durationInFrames={sec(2.4)}><HearDo /></Sequence>
    <Sequence from={sec(5.0)} durationInFrames={sec(5.6)}><TuneMi /></Sequence>
    <Sequence from={sec(10.6)} durationInFrames={sec(3.0)}><Result /></Sequence>
    <Sequence from={sec(13.6)}><Cta /></Sequence>
  </AbsoluteFill>
);
