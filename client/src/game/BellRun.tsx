import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { Dices, Pause, Play, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { Dialog } from '../components/Dialog';
import { useMotion } from '../components/MotionToggle';
import { ApiError, gameApi, type GameScore } from '../services/api';
import { createRun, type Hud, type Move, type Run } from './engine';
import { CLOSE_POINTS, randomName, scoreOf, STAR_POINTS, START_SPEED, TOP_SPEED, type Tally } from './rules';
import { createSound } from './sound';

/** Hidden behind the stray petal on the opening page. */
type Phase = 'menu' | 'playing' | 'paused' | 'over';
type Result = Tally & { score: number; record: boolean };
type Saved = { state: 'saving' } | { state: 'saved'; rank: number } | { state: 'failed' };

const KEYS = { id: 'educore.game.player', name: 'educore.game.name', best: 'educore.game.best' };
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Kept for this visit only. */ } };

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  return [...b].map((v, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + v.toString(16).padStart(2, '0')).join('');
}
function remembered(key: string, make: () => string) {
  const existing = read(key);
  if (existing) return existing;
  const value = make();
  write(key, value);
  return value;
}

const MOVES: Record<string, Move> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide',
};
const number = (n: number) => n.toLocaleString();

export default function BellRun({ onClose }: { onClose: () => void }) {
  const { reduced } = useMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Run | null>(null);
  const [sound] = useState(createSound);
  const [player] = useState(() => remembered(KEYS.id, newId));
  const [name, setName] = useState(() => remembered(KEYS.name, randomName));
  const [draft, setDraft] = useState(name);
  const [nameNote, setNameNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [phase, setPhaseState] = useState<Phase>('menu');
  const phaseRef = useRef<Phase>('menu');
  const setPhase = useCallback((next: Phase) => { phaseRef.current = next; setPhaseState(next); }, []);
  const [supported, setSupported] = useState(true);
  const [audible, setAudible] = useState(false);
  const [best, setBest] = useState(() => Number(read(KEYS.best)) || 0);
  const [result, setResult] = useState<Result | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [board, setBoard] = useState<GameScore[] | 'loading' | 'failed'>('loading');
  const [flash, setFlash] = useState<{ id: number; text: string } | null>(null);

  // Read by the engine's callbacks without restarting it.
  const live = useRef({ name, board, best, run: null as Promise<string> | null, target: '' });
  live.current.name = name;
  live.current.board = board;
  live.current.best = best;
  const hud = { score: useRef<HTMLElement>(null), stars: useRef<HTMLElement>(null), speed: useRef<HTMLElement>(null), chase: useRef<HTMLParagraphElement>(null) };

  const say = useCallback((text: string) => setFlash({ id: performance.now(), text }), []);

  useEffect(() => {
    gameApi.getScores(player).then(({ top }) => setBoard(top)).catch(() => setBoard('failed'));
  }, [player]);

  useEffect(() => {
    const onHud = (h: Hud) => {
      const score = scoreOf(h);
      if (hud.score.current) hud.score.current.textContent = number(score);
      if (hud.stars.current) hud.stars.current.textContent = String(h.stars);
      hud.speed.current?.style.setProperty('--v', String(Math.max(0.04, (h.speed - START_SPEED) / (TOP_SPEED - START_SPEED))));
      const { board: rows } = live.current;
      if (!hud.chase.current || !Array.isArray(rows)) return;
      const ahead = rows.filter((r) => !r.you && r.score > score).pop();
      const label = ahead ? ahead.name : rows.some((r) => !r.you) ? 'lead' : '';
      if (live.current.target && live.current.target !== label && live.current.target !== 'lead') say(`You passed ${live.current.target}`);
      live.current.target = label;
      hud.chase.current.textContent = ahead ? `Next: ${ahead.name}, ${number(ahead.score - score)} to go` : label === 'lead' ? 'You’re in the lead' : '';
    };
    const onOver = (tally: Tally) => {
      const score = scoreOf(tally);
      const record = score > live.current.best;
      if (record) { setBest(score); write(KEYS.best, String(score)); }
      setResult({ ...tally, score, record });
      setPhase('over');
      setSaved({ state: 'saving' });
      (live.current.run ?? Promise.reject(new Error('No run')))
        .then((run) => gameApi.saveScore({ run, playerId: player, name: live.current.name, ...tally }))
        .then(({ rank, top }) => { setSaved({ state: 'saved', rank }); setBoard(top); })
        .catch(() => setSaved({ state: 'failed' }));
    };
    try {
      engine.current = createRun({
        canvas: canvas.current!, calm: reduced, onHud, onOver,
        onEvent: (event) => { sound.play(event); if (event === 'close') say(`Close call, +${CLOSE_POINTS}`); },
      });
    } catch {
      setSupported(false);
    }
    return () => { engine.current?.dispose(); engine.current = null; };
    // The HUD refs never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, reduced, say, setPhase, sound]);

  useEffect(() => () => sound.close(), [sound]);

  const start = useCallback(() => {
    if (!engine.current) return;
    live.current.target = '';
    live.current.run = gameApi.startRun(player).then(({ run }) => run);
    live.current.run.catch(() => undefined);
    setSaved(null);
    setFlash(null);
    setPhase('playing');
    engine.current.start();
    canvas.current?.focus({ preventScroll: true });
  }, [player, setPhase]);

  const pause = useCallback((stop: boolean) => {
    if (phaseRef.current !== (stop ? 'playing' : 'paused')) return;
    engine.current?.pause(stop);
    setPhase(stop ? 'paused' : 'playing');
    if (!stop) canvas.current?.focus({ preventScroll: true });
  }, [setPhase]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'KeyP') { pause(phaseRef.current === 'playing'); return; }
      const move = MOVES[event.code];
      if (!move || phaseRef.current !== 'playing') return;
      event.preventDefault();
      if (!event.repeat) engine.current?.move(move);
    };
    const onHide = () => { if (document.hidden) pause(true); };
    addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    return () => { removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); };
  }, [pause]);

  // Swipe to move, tap to jump.
  const touch = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const onDown = (event: PointerEvent) => { touch.current = { x: event.clientX, y: event.clientY, done: false }; };
  const onDrag = (event: PointerEvent) => {
    const t = touch.current;
    if (!t || t.done || phaseRef.current !== 'playing') return;
    const dx = event.clientX - t.x;
    const dy = event.clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
    t.done = true;
    engine.current?.move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide');
  };
  const onUp = () => { if (touch.current && !touch.current.done && phaseRef.current === 'playing') engine.current?.move('jump'); touch.current = null; };

  // `name` is the last accepted name; `draft` is what is in the box.
  async function saveName(typed: string) {
    const wanted = typed.replace(/\s+/g, ' ').trim();
    if (wanted === name) { setDraft(name); setNameNote(null); return; }
    const accept = (accepted: string) => { setName(accepted); setDraft(accepted); write(KEYS.name, accepted); };
    try {
      const { name: accepted, top } = await gameApi.setName(player, wanted);
      accept(accepted);
      setBoard(top);
      setNameNote({ text: 'Name saved.', bad: false });
    } catch (err) {
      // Offline or on an older server, keep a sensible name here; the server still checks it with the score.
      const refused = err instanceof ApiError && err.code === 'NAME_NOT_ALLOWED';
      if (!refused && wanted.length >= 2) { accept(wanted); setNameNote(null); return; }
      setNameNote({ text: refused ? err.message : 'Use between 2 and 18 characters.', bad: true });
    }
  }

  const idle = phase === 'menu' || phase === 'over';

  return (
    <Dialog labelledBy="game-title" onClose={onClose}>
      <div className={`run run-${phase}`}>
        <canvas ref={canvas} tabIndex={-1} className="run-canvas" aria-label="Beat the bell, a running game"
          onPointerDown={onDown} onPointerMove={onDrag} onPointerUp={onUp} onPointerCancel={() => { touch.current = null; }} />

        <div className="run-tools">
          {(phase === 'playing' || phase === 'paused') && (
            <button type="button" onClick={() => pause(phase === 'playing')} aria-label={phase === 'playing' ? 'Pause' : 'Resume'}>
              {phase === 'playing' ? <Pause size={19} aria-hidden="true" /> : <Play size={19} aria-hidden="true" />}
            </button>
          )}
          <button type="button" aria-label="Sound" aria-pressed={audible} onClick={() => { sound.set(!audible); setAudible(!audible); }}>
            {audible ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
          </button>
          <button type="button" onClick={onClose} aria-label="Close game"><X size={20} aria-hidden="true" /></button>
        </div>

        {(phase === 'playing' || phase === 'paused') && (
          <div className="run-hud">
            <strong ref={hud.score as RefObject<HTMLElement>}>0</strong>
            <p ref={hud.chase} />
            <span className="run-stars"><i aria-hidden="true">★</i> <b ref={hud.stars as RefObject<HTMLElement>}>0</b></span>
            <span className="run-speed" ref={hud.speed as RefObject<HTMLSpanElement>} aria-hidden="true"><i /></span>
          </div>
        )}
        {phase === 'playing' && flash && <p key={flash.id} className="run-flash">{flash.text}</p>}
        {phase === 'paused' && (
          <div className="run-pause"><h2>Paused</h2><button type="button" className="run-go" onClick={() => pause(false)}>Resume</button></div>
        )}

        <h2 id="game-title" className="sr-only">Beat the bell</h2>
        {idle && (
          <div className="run-menu">
            <section className="run-main">
              {phase === 'menu' || !result ? (
                <>
                  <p className="run-title" aria-hidden="true"><span>Beat</span><span>the bell</span></p>
                  {supported
                    ? <p>It’s late, the lights are on and the corridor is a mess. How far can you get?</p>
                    : <p role="alert">This browser can’t show 3D graphics, so the game can’t start here. You can still see the scores.</p>}
                </>
              ) : (
                <div role="status">
                  <p className="run-verdict">{result.record ? 'Your best run yet' : 'The bell got you'}</p>
                  <p className="run-score">{number(result.score)}</p>
                  <dl className="run-sum">
                    <div><dt>Distance</dt><dd>{number(result.distance)} m</dd></div>
                    <div><dt>Stars</dt><dd>{result.stars} × {STAR_POINTS}</dd></div>
                    <div><dt>Close calls</dt><dd>{result.close} × {CLOSE_POINTS}</dd></div>
                  </dl>
                  <p className="run-rank">
                    {saved?.state === 'saving' && 'Saving your score…'}
                    {saved?.state === 'saved' && `You’re number ${number(saved.rank)} on the leaderboard.`}
                    {saved?.state === 'failed' && 'Couldn’t reach the leaderboard. Your best is saved on this device.'}
                  </p>
                </div>
              )}
              <div className="run-actions">
                {supported && <button type="button" className="run-go" onClick={start}>{phase === 'menu' ? 'Run' : 'Run again'}</button>}
                <form className="run-name" onSubmit={(event) => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
                  <label htmlFor="run-name">Your name</label>
                  <input id="run-name" maxLength={18} autoComplete="off" spellCheck={false} enterKeyHint="done" value={draft} aria-describedby="run-name-note" aria-invalid={nameNote?.bad}
                    onChange={(event) => { setDraft(event.target.value); setNameNote(null); }} onBlur={() => void saveName(draft)} />
                  <button type="button" className="run-dice" onClick={() => void saveName(randomName())} aria-label="Pick a random name" title="Pick a random name"><Dices size={20} aria-hidden="true" /></button>
                </form>
              </div>
              <p id="run-name-note" className={`run-note ${nameNote?.bad ? 'is-bad' : ''}`} role="status">{nameNote?.text ?? 'Everyone can see this name, so don’t use your full real name.'}</p>
              {phase === 'menu' && supported && (
                <ul className="run-keys">
                  <li><kbd>←</kbd><kbd>→</kbd> Change lane</li><li><kbd>↑</kbd> Jump</li><li><kbd>↓</kbd> Slide</li>
                  <li className="run-swipe">Swipe sideways to change lane, up to jump, down to slide</li>
                </ul>
              )}
            </section>

            <section className="run-board" aria-labelledby="board-title">
              <h3 id="board-title"><Trophy size={18} aria-hidden="true" /> Top runners</h3>
              {board === 'loading' ? <p>Loading scores…</p>
                : board === 'failed' ? <p>The leaderboard isn’t available right now.</p>
                : board.length === 0 ? <p>No scores yet. Be the first.</p>
                : <ol>{board.map((row, i) => (
                  <li key={`${row.name}-${i}`} className={row.you ? 'is-you' : undefined}>
                    <b>{i + 1}</b><span>{row.name}{row.you && ' (you)'}</span><strong>{number(row.score)}</strong>
                  </li>
                ))}</ol>}
              {best > 0 && <p className="run-best">Your best <strong>{number(best)}</strong></p>}
            </section>
          </div>
        )}
      </div>
    </Dialog>
  );
}
