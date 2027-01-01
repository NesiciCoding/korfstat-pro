import type { TickerData } from '../types/ticker';

export const formatTickerClock = (seconds: number): string => {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
};

export const normalizeTickerData = (raw: any): TickerData | null => {
    if (!raw || raw.error || raw.message) return null;

    if (raw.clock && raw.score) {
        const timeRemaining = Number(raw.clock.timeRemaining) || 0;
        const halfDurationSeconds = Number(raw.clock.halfDurationSeconds) || 1500;
        return {
            matchId: raw.matchId ?? null,
            status: raw.status ?? 'IN_PROGRESS',
            clock: {
                period: Number(raw.clock.period) || 1,
                timerRunning: Boolean(raw.clock.timerRunning),
                timeRemaining,
                elapsedSeconds: Number.isFinite(raw.clock.elapsedSeconds)
                    ? raw.clock.elapsedSeconds
                    : Math.max(0, halfDurationSeconds - timeRemaining),
                halfDurationSeconds,
                currentMinute: Number.isFinite(raw.clock.currentMinute)
                    ? raw.clock.currentMinute
                    : Math.ceil(((Number(raw.clock.period) || 1) - 1) * (halfDurationSeconds / 60) + timeRemaining / 60),
                display: raw.clock.display ?? formatTickerClock(timeRemaining),
            },
            score: {
                home: Number(raw.score.home) || 0,
                away: Number(raw.score.away) || 0,
                homeTeam: raw.score.homeTeam ?? 'Home',
                awayTeam: raw.score.awayTeam ?? 'Away',
                homeColor: raw.score.homeColor ?? 'blue',
                awayColor: raw.score.awayColor ?? 'red',
            },
            shotClock: raw.shotClock ?? null,
            shotClockRunning: Boolean(raw.shotClockRunning),
            updatedAt: Number(raw.updatedAt) || Date.now(),
            lastEvent: raw.lastEvent ?? null,
        };
    }

    // Backwards-compatible fallback for the old TickerOverlay REST shape.
    const remaining = Number(raw.timer?.remaining) || 0;
    const halfDurationSeconds = Number(raw.halfDurationSeconds) || 1500;
    const elapsedSeconds = Math.max(0, halfDurationSeconds - remaining);
    const period = Number(raw.period) || 1;

    return {
        matchId: raw.matchId ?? raw.id ?? null,
        status: raw.status ?? 'IN_PROGRESS',
        clock: {
            period,
            timerRunning: Boolean(raw.timer?.isRunning),
            timeRemaining: remaining,
            elapsedSeconds,
            halfDurationSeconds,
            currentMinute: Math.ceil((period - 1) * (halfDurationSeconds / 60) + elapsedSeconds / 60),
            display: raw.timer?.display ?? formatTickerClock(remaining),
        },
        score: {
            home: Number(raw.homeTeam?.score) || 0,
            away: Number(raw.awayTeam?.score) || 0,
            homeTeam: raw.homeTeam?.name ?? 'Home',
            awayTeam: raw.awayTeam?.name ?? 'Away',
            homeColor: raw.homeTeam?.color ?? 'blue',
            awayColor: raw.awayTeam?.color ?? 'red',
        },
        shotClock: raw.shotClock ?? null,
        shotClockRunning: Boolean(raw.shotClockRunning),
        updatedAt: Number(raw.updatedAt) || Date.now(),
        lastEvent: raw.lastEvent ?? null,
    };
};

export const getLiveTickerValues = (data: TickerData, now: number = Date.now()) => {
    const updatedAt = data.updatedAt || now;
    const timerRunning = Boolean(data.clock.timerRunning);
    const shotClockRunning = Boolean(data.shotClockRunning);
    const canTick = timerRunning || shotClockRunning;
    const delta = canTick ? Math.max(0, (now - updatedAt) / 1000) : 0;

    const halfDurationSeconds = data.clock.halfDurationSeconds || 1500;
    const elapsedBase = Number.isFinite(data.clock.elapsedSeconds)
        ? data.clock.elapsedSeconds
        : Math.max(0, halfDurationSeconds - data.clock.timeRemaining);
    const elapsedSeconds = Math.min(halfDurationSeconds, Math.max(0, elapsedBase + (timerRunning ? delta : 0)));
    const timeRemaining = Math.max(0, data.clock.timeRemaining - (timerRunning ? delta : 0));
    const baseMinute = Number.isFinite(data.clock.currentMinute)
        ? data.clock.currentMinute
        : Math.ceil((data.clock.period - 1) * (halfDurationSeconds / 60) + elapsedSeconds / 60);
    const currentMinute = baseMinute + (timerRunning ? Math.floor(delta / 60) : 0);
    const shotClock = data.shotClock === null || data.shotClock === undefined
        ? null
        : Math.max(0, Math.ceil(data.shotClock - (shotClockRunning ? delta : 0)));

    return {
        timeRemaining,
        currentMinute,
        display: formatTickerClock(timeRemaining),
        shotClock,
    };
};
