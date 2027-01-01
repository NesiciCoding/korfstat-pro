import { describe, it, expect } from 'vitest';
import { getLiveTickerValues, normalizeTickerData } from '../ticker';
import type { TickerData } from '../../types/ticker';

const baseData: TickerData = {
    matchId: 'm1',
    status: 'LIVE',
    clock: {
        period: 1,
        timerRunning: true,
        timeRemaining: 600,
        elapsedSeconds: 900,
        halfDurationSeconds: 1500,
        currentMinute: 15,
        display: '10:00',
    },
    score: {
        home: 10,
        away: 8,
        homeTeam: 'Home',
        awayTeam: 'Away',
        homeColor: 'blue',
        awayColor: 'red',
    },
    shotClock: 14,
    shotClockRunning: true,
    updatedAt: 100000,
    lastEvent: null,
};

describe('ticker client values', () => {
    it('ticks the timer and shot clock between server updates', () => {
        const live = getLiveTickerValues(baseData, 103500);

        expect(live.timeRemaining).toBeCloseTo(596.5);
        expect(live.display).toBe('9:56');
        expect(live.currentMinute).toBe(15);
        expect(live.shotClock).toBe(11);
    });

    it('advances the minute and clamps the shot clock after a full minute', () => {
        const live = getLiveTickerValues(baseData, 160000);

        expect(live.timeRemaining).toBe(540);
        expect(live.currentMinute).toBe(16);
        expect(live.shotClock).toBe(0);
    });

    it('supports the legacy overlay shape during normalization', () => {
        const normalized = normalizeTickerData({
            homeTeam: { name: 'Royals', color: '#ff0000', score: 10 },
            awayTeam: { name: 'Wolves', color: '#0000ff', score: 8 },
            timer: { display: '12:34', isRunning: false, remaining: 754 },
            period: 1,
            shotClock: 14,
        });

        expect(normalized).not.toBeNull();
        expect(normalized?.score.homeTeam).toBe('Royals');
        expect(normalized?.clock.timeRemaining).toBe(754);
        expect(normalized?.clock.display).toBe('12:34');
        expect(normalized?.shotClock).toBe(14);
    });
});
