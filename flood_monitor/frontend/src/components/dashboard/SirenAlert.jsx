import { useEffect, useRef, useState } from 'react';
import { shouldSiren, getFloodConfig } from '../../utils/floodUtils';
import { Volume2, VolumeX, Bell } from 'lucide-react';

export function SirenAlert({ level }) {
  const [muted,     setMuted]     = useState(false);
  const [unlocked,  setUnlocked]  = useState(false);
  const [playing,   setPlaying]   = useState(false);
  const audioRef  = useRef(null);
  const ctxRef    = useRef(null);
  const intervalRef = useRef(null);

  const active  = shouldSiren(level);
  const config  = getFloodConfig(level);

  const playSiren = () => {
    try {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)();
      ctxRef.current = ctx;

      const beep = (startTime, freq1, freq2, duration) => {
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(freq1, startTime);
        osc.frequency.linearRampToValueAtTime(freq2, startTime + duration / 2);
        osc.frequency.linearRampToValueAtTime(freq1, startTime + duration);

        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
        gain.gain.linearRampToValueAtTime(0.3, startTime + duration - 0.05);
        gain.gain.linearRampToValueAtTime(0, startTime + duration);

        osc.type = 'sawtooth';
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      const now = ctx.currentTime;
      beep(now,        880, 440, 0.5);
      beep(now + 0.55, 440, 880, 0.5);
      beep(now + 1.1,  880, 440, 0.5);

      setPlaying(true);

      intervalRef.current = setInterval(() => {
        if (!ctxRef.current) return;
        const t = ctxRef.current.currentTime;
        beep(t,        880, 440, 0.5);
        beep(t + 0.55, 440, 880, 0.5);
        beep(t + 1.1,  880, 440, 0.5);
      }, 2000);

    } catch (e) {
      console.error('Siren error:', e);
    }
  };

  const stopSiren = () => {
    clearInterval(intervalRef.current);
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setPlaying(false);
  };

  const handleUnlock = () => {
    setUnlocked(true);
    if (active && !muted) playSiren();
  };

  useEffect(() => {
    if (!active || muted || !unlocked) {
      stopSiren();
      return;
    }
    playSiren();
    return () => stopSiren();
  }, [active, muted, unlocked, level]);

  if (!active) return null;

  return (
    <div
      className={`flex items-center justify-between rounded-xl px-4 py-3 border siren-pulse`}
      style={{
        backgroundColor: config.color + '15',
        borderColor:     config.color + '60',
      }}>
      <div className="flex items-center gap-3">
        <span className="w-3 h-3 rounded-full blink" style={{ backgroundColor: '#ef4444' }} />
        <div>
          <span className="font-bold text-sm" style={{ color: config.color }}>
            🚨 SIREN ACTIVE — {config.label.toUpperCase()}
          </span>
          <div className="text-xs text-slate-400 mt-0.5">
            Alerts have been dispatched to all users
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!unlocked && (
          <button
            onClick={handleUnlock}
            className="flex items-center gap-1.5 text-xs bg-red-700 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg transition-colors"
            title="Click to enable siren sound">
            <Bell size={12} />
            Enable Siren
          </button>
        )}
        <button
          onClick={() => {
            setMuted(m => !m);
            if (!muted) stopSiren();
            else if (unlocked) playSiren();
          }}
          className="text-slate-400 hover:text-white transition-colors p-1.5"
          title={muted ? 'Unmute siren' : 'Mute siren'}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>
    </div>
  );
}