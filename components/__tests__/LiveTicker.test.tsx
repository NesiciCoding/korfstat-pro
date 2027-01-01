import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import LiveTicker from '../LiveTicker';

// Mock socket.io-client
const mockSocket = {
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
};

vi.mock('socket.io-client', () => ({
    io: vi.fn(() => mockSocket),
}));

// Mock fetch
global.fetch = vi.fn();

const makeTickerData = (overrides = {}) => ({
    matchId: 'test-match',
    status: 'LIVE',
    clock: {
        period: 1,
        timerRunning: true,
        timeRemaining: 600,
        elapsedSeconds: 900,
        halfDurationSeconds: 1500,
        currentMinute: 15,
        display: '10:00'
    },
    score: {
        home: 10,
        away: 8,
        homeTeam: 'Home Team',
        awayTeam: 'Away Team',
        homeColor: 'blue',
        awayColor: 'red'
    },
    shotClock: 14,
    shotClockRunning: false,
    updatedAt: Date.now(),
    lastEvent: { type: 'GOAL', description: 'Home Team score!', timestamp: Date.now() },
    ...overrides
});

describe('LiveTicker', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSocket.on.mockImplementation(() => mockSocket);
        (global.fetch as any).mockResolvedValue({
            ok: true,
            json: () => Promise.resolve(makeTickerData()),
        });
    });

    it('renders loading state initially', async () => {
        render(<LiveTicker />);
        expect(screen.getByText(/Connecting to Match.../i)).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByText(/Connecting to Match.../i)).not.toBeInTheDocument());
        await screen.findByText('Home Team');
    });

    it('renders match data and shot clock after successful fetch', async () => {
        render(<LiveTicker />);

        expect(await screen.findByText('Home Team')).toBeInTheDocument();
        expect(await screen.findByText('Away Team')).toBeInTheDocument();
        expect(await screen.findByText('10')).toBeInTheDocument();
        expect(await screen.findByText('8')).toBeInTheDocument();
        expect(await screen.findByText("15'")).toBeInTheDocument();
        expect(screen.getByTestId('live-ticker-shot-clock')).toHaveTextContent('SC 14');
    });

    it('displays the last event description', async () => {
        render(<LiveTicker />);

        expect(await screen.findByText(/Home Team score!/i)).toBeInTheDocument();
        expect(await screen.findByText('[GOAL]')).toBeInTheDocument();
    });

    it('updates when socket emits ticker-update', async () => {
        let updateCallback: any;
        mockSocket.on.mockImplementation((event, cb) => {
            if (event === 'ticker-update') updateCallback = cb;
            return mockSocket;
        });

        render(<LiveTicker />);

        expect(await screen.findByText('Home Team')).toBeInTheDocument();

        const updatedData = makeTickerData({
            clock: {
                period: 1,
                timerRunning: true,
                timeRemaining: 540,
                elapsedSeconds: 960,
                halfDurationSeconds: 1500,
                currentMinute: 16,
                display: '09:00'
            },
            score: {
                home: 11,
                away: 8,
                homeTeam: 'Home Team',
                awayTeam: 'Away Team',
                homeColor: 'blue',
                awayColor: 'red'
            },
            shotClock: 12,
            updatedAt: Date.now(),
            lastEvent: { type: 'GOAL', description: 'Another goal!', timestamp: Date.now() }
        });

        act(() => {
            updateCallback(updatedData);
        });

        expect(await screen.findByText('11')).toBeInTheDocument();
        expect(await screen.findByText("16'")).toBeInTheDocument();
        expect(await screen.findByText(/Another goal!/i)).toBeInTheDocument();
        expect(screen.getByTestId('live-ticker-shot-clock')).toHaveTextContent('SC 12');
    });

    it('shows offline state when no data and socket disconnected', async () => {
        (global.fetch as any).mockRejectedValue(new Error('API Down'));

        let disconnectCallback: any;
        mockSocket.on.mockImplementation((event, cb) => {
            if (event === 'connect') cb();
            if (event === 'disconnect') disconnectCallback = cb;
            return mockSocket;
        });

        render(<LiveTicker />);

        act(() => {
            disconnectCallback();
        });

        expect(await screen.findByText(/No Active Match Found/i)).toBeInTheDocument();
    });
});
