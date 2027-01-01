import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import TickerOverlay from '../TickerOverlay';

// Mock Socket.io-client
const mockSocketOn = vi.fn();
const mockSocketEmit = vi.fn();
const mockSocketDisconnect = vi.fn();

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: mockSocketOn,
    emit: mockSocketEmit,
    disconnect: mockSocketDisconnect,
  }),
}));

describe('TickerOverlay', () => {
  const makeTickerData = () => ({
    matchId: 'test-match',
    status: 'LIVE',
    clock: {
      period: 1,
      timerRunning: true,
      timeRemaining: 754,
      elapsedSeconds: 746,
      halfDurationSeconds: 1500,
      currentMinute: 13,
      display: '12:34'
    },
    score: {
      home: 10,
      away: 8,
      homeTeam: 'Royals',
      awayTeam: 'Wolves',
      homeColor: '#ff0000',
      awayColor: '#0000ff'
    },
    shotClock: 14,
    shotClockRunning: false,
    updatedAt: Date.now(),
    lastEvent: null
  });

  beforeEach(() => {
    vi.clearAllMocks();

    // Define origin and search before render
    const location = {
      origin: 'http://localhost',
      search: '?theme=modern&sc=true'
    };
    Object.defineProperty(window, 'location', {
      value: location,
      writable: true,
      configurable: true
    });

    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(makeTickerData())
      })
    );
  });

  it('should render the team names and scores from initial fetch', async () => {
    render(<TickerOverlay />);

    const connectCallback = mockSocketOn.mock.calls.find(call => call[0] === 'connect')?.[1];
    if (connectCallback) connectCallback();

    await waitFor(() => {
      expect(screen.getByText('Royals')).toBeInTheDocument();
      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('Wolves')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();
    });
  });

  it('should update the UI when receiving ticker-update from socket', async () => {
    render(<TickerOverlay />);

    const connectCallback = mockSocketOn.mock.calls.find(call => call[0] === 'connect')?.[1];
    if (connectCallback) connectCallback();

    await waitFor(() => {
      expect(screen.getByText('Royals')).toBeInTheDocument();
    });

    const updateCallback = mockSocketOn.mock.calls.find(call => call[0] === 'ticker-update')[1];
    const updatedData = makeTickerData();
    updatedData.score.home = 11;
    updateCallback(updatedData);

    await waitFor(() => {
      expect(screen.getByText('11')).toBeInTheDocument();
    });
  });

  it('should show the shot clock if the sc parameter is true', async () => {
    render(<TickerOverlay />);

    const connectCallback = mockSocketOn.mock.calls.find(call => call[0] === 'connect')?.[1];
    if (connectCallback) connectCallback();

    await waitFor(() => {
      expect(screen.getByTestId('ticker-overlay-shot-clock')).toHaveTextContent('14');
    });
  });

  it('should hide the shot clock if the sc parameter is false', async () => {
    window.location.search = '?theme=modern&sc=false';
    render(<TickerOverlay />);

    const connectCallback = mockSocketOn.mock.calls.find(call => call[0] === 'connect')?.[1];
    if (connectCallback) connectCallback();

    await waitFor(() => {
      expect(screen.getByText('Royals')).toBeInTheDocument();
    });

    expect(screen.queryByTestId('ticker-overlay-shot-clock')).not.toBeInTheDocument();
  });

  it('should show disconnect warning when socket is down', async () => {
    render(<TickerOverlay />);

    const connectCallback = mockSocketOn.mock.calls.find(call => call[0] === 'connect')?.[1];
    if (connectCallback) connectCallback();

    await waitFor(() => {
      expect(screen.getByText('Royals')).toBeInTheDocument();
    });

    const disconnectCallback = mockSocketOn.mock.calls.find(call => call[0] === 'disconnect')?.[1];
    if (disconnectCallback) disconnectCallback();

    await waitFor(() => {
      expect(screen.getByText(/Disconnected from Server/i)).toBeInTheDocument();
    });
  });
});
