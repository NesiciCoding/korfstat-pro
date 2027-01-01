import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { getServerBase } from '../lib/serverUrl';
import type { TickerData } from '../types/ticker';
import { getLiveTickerValues, normalizeTickerData } from '../utils/ticker';

const TickerOverlay: React.FC = () => {
  const [data, setData] = useState<TickerData | null>(null);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const dataRef = useRef<TickerData | null>(null);
  const joinedMatchRef = useRef<string | null>(null);

  const searchParams = new URLSearchParams(window.location.search);
  const matchIdParam = searchParams.get('matchId');

  // Customization via URL Params
  const theme = searchParams.get('theme') || 'modern';
  const accentColor = searchParams.get('color') || '#6366f1';
  const showShotClock = searchParams.get('sc') === 'true';

  useEffect(() => {
    const socket: Socket = io(getServerBase());

    const joinMatch = (matchId: string | null | undefined, force = false) => {
      if (!matchId) return;
      if (!force && joinedMatchRef.current === matchId) return;
      joinedMatchRef.current = matchId;
      (socket as any).emit?.('join-match', matchId);
    };

    const applyData = (incoming: unknown) => {
      const normalized = normalizeTickerData(incoming);
      if (!normalized) return;
      dataRef.current = normalized;
      setData(normalized);
      joinMatch(normalized.matchId);
    };

    socket.on('connect', () => {
      setConnected(true);
      if (matchIdParam) {
        joinMatch(matchIdParam, true);
      } else {
        // Initial fetch for latest
        fetch(`${getServerBase()}/api/ticker`)
          .then(res => res.json())
          .then(initialData => applyData(initialData))
          .catch(console.error);
      }
    });

    socket.on('ticker-update', (newData: unknown) => {
      applyData(newData);
    });

    socket.on('disconnect', () => {
      joinedMatchRef.current = null;
      setConnected(false);
    });

    return () => {
      socket.disconnect();
    };
  }, [matchIdParam]);

  useEffect(() => {
    setNow(Date.now());
    if (!data || (!data.clock.timerRunning && !data.shotClockRunning)) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [data]);

  if (!data) return null;

  const live = getLiveTickerValues(data, now);
  const isMinimal = theme === 'minimal';

  return (
    <div className={`fixed bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-0 font-sans select-none ${isMinimal ? 'scale-75' : ''}`}>
      {/* Home Team */}
      <div className="flex items-center">
        <div
          className="px-6 py-3 bg-white text-gray-900 font-black uppercase italic tracking-tighter text-2xl shadow-xl rounded-l-2xl border-b-4 border-gray-100"
          style={{ borderLeft: `8px solid ${data.score.homeColor}` }}
        >
          {data.score.homeTeam}
        </div>
        <div className="px-5 py-3 bg-gray-900 text-white font-black text-3xl shadow-xl border-b-4 border-black">
          {data.score.home}
        </div>
      </div>

      {/* Center / Timer Area */}
      <div className="flex flex-col items-center justify-center bg-indigo-600 px-6 py-2 shadow-2xl border-b-4 border-indigo-800 min-w-[120px] relative overflow-hidden group">
        <div className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60 mb-0.5">
          {data.clock.period}º PERIOD
        </div>
        <div className={`text-2xl font-mono font-black text-white ${!data.clock.timerRunning ? 'animate-pulse opacity-70' : ''}`}>
          {live.display}
        </div>

        {showShotClock && live.shotClock !== null && (
          <div data-testid="ticker-overlay-shot-clock" className="absolute -top-1 -right-1 bg-amber-500 text-gray-900 font-black px-2 py-0.5 text-xs rounded-bl-lg shadow-md border-b-2 border-l-2 border-amber-700">
            {live.shotClock}
          </div>
        )}
      </div>

      {/* Away Team */}
      <div className="flex items-center">
        <div className="px-5 py-3 bg-gray-900 text-white font-black text-3xl shadow-xl border-b-4 border-black">
          {data.score.away}
        </div>
        <div
          className="px-6 py-3 bg-white text-gray-900 font-black uppercase italic tracking-tighter text-2xl shadow-xl rounded-r-2xl border-b-4 border-gray-100"
          style={{ borderRight: `8px solid ${data.score.awayColor}` }}
        >
          {data.score.awayTeam}
        </div>
      </div>

      {!connected && (
        <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[8px] font-bold text-red-500 uppercase tracking-widest bg-white px-2 py-0.5 rounded shadow-sm">
          Disconnected from Server
        </div>
      )}
    </div>
  );
};

export default TickerOverlay;
