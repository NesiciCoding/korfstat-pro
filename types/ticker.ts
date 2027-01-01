export interface TickerData {
    matchId: string | null;
    status: string;
    clock: {
        period: number;
        timerRunning: boolean;
        timeRemaining: number;
        elapsedSeconds: number;
        halfDurationSeconds: number;
        currentMinute: number;
        display: string;
    };
    score: {
        home: number;
        away: number;
        homeTeam: string;
        awayTeam: string;
        homeColor: string;
        awayColor: string;
    };
    shotClock: number | null;
    shotClockRunning: boolean;
    updatedAt: number;
    lastEvent: {
        type: string;
        description: string;
        timestamp: number;
    } | null;
}
