import { describe, it, expect } from 'vitest';
import { getTickerData } from '../index.js';

const NOW = 1700000000000;

const makeMatchState = (overrides = {}) => ({
    id: 'm1',
    halfDurationSeconds: 1500,
    currentHalf: 1,
    homeTeam: {
        id: 'home-team',
        name: 'Royals',
        color: '#ff0000',
        players: [{ id: 'p1', name: 'Alice' }]
    },
    awayTeam: {
        id: 'away-team',
        name: 'Wolves',
        color: '#0000ff',
        players: [{ id: 'p2', name: 'Bob' }]
    },
    events: [
        { type: 'SHOT', result: 'GOAL', teamId: 'home-team', playerId: 'p1', timestamp: 100 },
        { type: 'SHOT', result: 'MISS', teamId: 'home-team', playerId: 'p1', timestamp: 200 },
        { type: 'SHOT', result: 'GOAL', teamId: 'away-team', playerId: 'p2', timestamp: 300 }
    ],
    timer: { elapsedSeconds: 120, isRunning: false },
    shotClock: { seconds: 25, isRunning: false },
    // Legacy/wrong fields must be ignored.
    matchId: 'legacy-wrong-id',
    period: 9,
    timeRemaining: 1,
    timerRunning: true,
    ...overrides
});

describe('Server Ticker Logic', () => {
    it('derives the shared ticker DTO from MatchState fields and team ids', () => {
        const data = getTickerData(makeMatchState(), NOW);

        expect(data.matchId).toBe('m1');
        expect(data.clock.period).toBe(1);
        expect(data.clock.timerRunning).toBe(false);
        expect(data.clock.timeRemaining).toBe(1380);
        expect(data.clock.currentMinute).toBe(2);
        expect(data.score.home).toBe(1);
        expect(data.score.away).toBe(1);
        expect(data.score.homeTeam).toBe('Royals');
        expect(data.score.awayTeam).toBe('Wolves');
        expect(data.score.homeColor).toBe('#ff0000');
        expect(data.score.awayColor).toBe('#0000ff');
        expect(data.shotClock).toBe(25);
        expect(data.shotClockRunning).toBe(false);
        expect(data.updatedAt).toBe(NOW);
    });

    it('includes the last significant event with its description', () => {
        const data = getTickerData(makeMatchState(), NOW);
        expect(data.lastEvent).not.toBeNull();
        expect(data.lastEvent.type).toBe('SHOT');
        expect(data.lastEvent.description).toContain('GOAL by Bob');
    });

    it('counts both SHOT and GOAL event types for the home and away team ids', () => {
        const state = makeMatchState({
            events: [
                { type: 'SHOT', result: 'GOAL', teamId: 'home-team', playerId: 'p1', timestamp: 100 },
                { type: 'GOAL', result: 'GOAL', teamId: 'away-team', playerId: 'p2', timestamp: 200 },
                { type: 'GOAL', result: 'GOAL', teamId: 'away-team', playerId: 'p2', timestamp: 300 }
            ]
        });
        const data = getTickerData(state, NOW);
        expect(data.score.home).toBe(1);
        expect(data.score.away).toBe(2);
        expect(data.lastEvent.type).toBe('GOAL');
        expect(data.lastEvent.description).toContain('GOAL by Bob');
    });

    it('computes the current minute in the second half', () => {
        const data = getTickerData(makeMatchState({ currentHalf: 2, timer: { elapsedSeconds: 180, isRunning: false } }), NOW);
        expect(data.clock.period).toBe(2);
        expect(data.clock.currentMinute).toBe(28);
    });

    it('derives live timer and running shot clock values from lastStartTime', () => {
        const state = makeMatchState({
            events: [],
            timer: { elapsedSeconds: 100, isRunning: true, lastStartTime: NOW - 5000 },
            shotClock: { seconds: 20, isRunning: true, lastStartTime: NOW - 3000 }
        });
        const data = getTickerData(state, NOW);

        expect(data.clock.timerRunning).toBe(true);
        expect(data.clock.elapsedSeconds).toBe(105);
        expect(data.clock.timeRemaining).toBe(1395);
        expect(data.clock.display).toBe('23:15');
        expect(data.clock.currentMinute).toBe(2);
        expect(data.shotClock).toBe(17);
        expect(data.shotClockRunning).toBe(true);
    });

    it('uses profile period duration when halfDurationSeconds is missing', () => {
        const state = makeMatchState({
            halfDurationSeconds: undefined,
            profile: { periodDurationSeconds: 600, halfDuration: 10, shotClockDurationSeconds: 25 },
            timer: { elapsedSeconds: 60, isRunning: false },
            currentHalf: 2
        });
        const data = getTickerData(state, NOW);
        expect(data.clock.halfDurationSeconds).toBe(600);
        expect(data.clock.timeRemaining).toBe(540);
        expect(data.clock.currentMinute).toBe(11);
    });

    it('returns null for empty state', () => {
        expect(getTickerData(null)).toBeNull();
    });
});
