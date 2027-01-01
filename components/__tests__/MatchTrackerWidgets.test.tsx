import { describe, it, expect, vi } from 'vitest';
import { renderWithProviders, screen, fireEvent } from '../../test/test-utils';
import MatchHeader from '../MatchTracker/MatchHeader';
import QuickActionsBar from '../MatchTracker/QuickActionsBar';
import PhaseModals from '../MatchTracker/PhaseModals';

const matchState = {
  id: 'm1',
  isConfigured: true,
  currentHalf: 1,
  halfDurationSeconds: 1500,
  homeTeam: { id: 'HOME', name: 'Home', color: '#ff0000', players: [], substitutionCount: 8 },
  awayTeam: { id: 'AWAY', name: 'Away', color: '#0000ff', players: [], substitutionCount: 8 },
  events: [],
  possession: 'HOME',
  timer: { elapsedSeconds: 10, isRunning: false },
  shotClock: { seconds: 20, isRunning: false },
} as any;

describe('MatchHeader', () => {
  const stateWithEvent = {
    ...matchState,
    events: [{ id: 'e1', teamId: 'HOME', type: 'SHOT', result: 'GOAL' }],
  };
  const baseProps = {
    matchState: stateWithEvent,
    soundEnabled: true,
    isListening: false,
    refWatchMode: false,
    broadcasterEnabled: true,
    onToggleSound: vi.fn(),
    onUndo: vi.fn(),
    onToggleVoice: vi.fn(),
    onToggleRefWatch: vi.fn(),
    onManualClip: vi.fn(),
    onTimeout: vi.fn(),
    onToggleVotingShare: vi.fn(),
    onShare: vi.fn(),
    onPhaseEnd: vi.fn(),
    onTogglePossession: vi.fn(),
  };

  it('calls every desktop action handler', () => {
    const props = { ...baseProps, soundEnabled: false, isListening: true, refWatchMode: true };
    renderWithProviders(<MatchHeader {...props} />);

    fireEvent.click(screen.getByTestId('switch-possession-btn'));
    fireEvent.click(screen.getByTestId('undo-btn'));
    fireEvent.click(screen.getByTestId('timeout-btn'));
    fireEvent.click(screen.getByTestId('end-period-btn'));
    fireEvent.click(screen.getByTestId('mute-btn'));
    fireEvent.click(screen.getByTestId('voice-btn'));
    fireEvent.click(screen.getByTestId('ref-watch-toggle'));
    fireEvent.click(screen.getByTestId('manual-clip-btn'));
    fireEvent.click(screen.getByTestId('vote-btn'));
    fireEvent.click(screen.getByTestId('share-match-btn'));

    expect(props.onTogglePossession).toHaveBeenCalled();
    expect(props.onUndo).toHaveBeenCalled();
    expect(props.onTimeout).toHaveBeenCalled();
    expect(props.onPhaseEnd).toHaveBeenCalled();
    expect(props.onToggleSound).toHaveBeenCalled();
    expect(props.onToggleVoice).toHaveBeenCalled();
    expect(props.onToggleRefWatch).toHaveBeenCalled();
    expect(props.onManualClip).toHaveBeenCalled();
    expect(props.onToggleVotingShare).toHaveBeenCalled();
    expect(props.onShare).toHaveBeenCalled();
  });

  it('opens the overflow menu, triggers actions and closes on outside click', () => {
    const props = { ...baseProps, soundEnabled: false, isListening: true, refWatchMode: true };
    renderWithProviders(<MatchHeader {...props} />);

    fireEvent.click(screen.getByTestId('header-overflow-btn'));

    fireEvent.click(screen.getAllByTestId('mute-btn').at(-1)!);
    expect(props.onToggleSound).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    fireEvent.click(screen.getAllByTestId('voice-btn').at(-1)!);
    expect(props.onToggleVoice).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    fireEvent.click(screen.getAllByTestId('ref-watch-toggle').at(-1)!);
    expect(props.onToggleRefWatch).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    fireEvent.click(screen.getAllByTestId('manual-clip-btn').at(-1)!);
    expect(props.onManualClip).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    fireEvent.click(screen.getAllByTestId('vote-btn').at(-1)!);
    expect(props.onToggleVotingShare).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    fireEvent.click(screen.getAllByTestId('share-match-btn').at(-1)!);
    expect(props.onShare).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByTestId('header-overflow-btn')).toBeInTheDocument();
  });

  it('hides the manual clip action in the overflow when broadcaster is disabled', () => {
    renderWithProviders(<MatchHeader {...baseProps} broadcasterEnabled={false} />);

    fireEvent.click(screen.getByTestId('header-overflow-btn'));
    expect(screen.getAllByTestId('manual-clip-btn')).toHaveLength(1);
    expect(screen.getByTestId('manual-clip-btn')).toBeDisabled();
  });
});

describe('QuickActionsBar', () => {
  it('calls action handlers, ref-watch and log toggle', () => {
    const onAction = vi.fn();
    const onOpenRefWatch = vi.fn();
    const onToggleLog = vi.fn();
    renderWithProviders(
      <QuickActionsBar
        refWatchMode={true}
        showLog={true}
        onAction={onAction}
        onOpenRefWatch={onOpenRefWatch}
        onToggleLog={onToggleLog}
      />
    );

    for (const label of ['matchTracker.goal', 'matchTracker.miss', 'matchTracker.penalty', 'matchTracker.freePass', 'matchTracker.turnover', 'matchTracker.rebound']) {
      fireEvent.click(screen.getByText(label));
    }
    expect(onAction.mock.calls.map(c => c[0])).toEqual([
      'GOAL', 'MISS', 'PENALTY', 'FREE_THROW', 'TURNOVER', 'REBOUND',
    ]);

    fireEvent.click(screen.getByTestId('quick-ref-watch-btn'));
    expect(onOpenRefWatch).toHaveBeenCalled();

    fireEvent.click(screen.getByTitle('Match log'));
    expect(onToggleLog).toHaveBeenCalled();
  });

  it('hides ref-watch and log controls when disabled', () => {
    renderWithProviders(
      <QuickActionsBar refWatchMode={false} onAction={vi.fn()} onOpenRefWatch={vi.fn()} />
    );

    expect(screen.queryByTestId('quick-ref-watch-btn')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Match log')).not.toBeInTheDocument();
  });
});

describe('PhaseModals', () => {
  const createProps = (activeModal: any) => ({
    show: true,
    activeModal,
    customDuration: 10,
    onClose: vi.fn(),
    onCustomDurationChange: vi.fn(),
    onStartBreak: vi.fn(),
    onStartNextPeriod: vi.fn(),
    onSetActiveModal: vi.fn(),
    onFinishMatch: vi.fn(),
  });

  it('renders nothing when hidden', () => {
    const props = createProps('END_HALF');
    const { container } = renderWithProviders(<PhaseModals {...props} show={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('handles half end choices', () => {
    const props = createProps('END_HALF');
    renderWithProviders(<PhaseModals {...props} />);

    fireEvent.click(screen.getByTestId('start-break-btn-main'));
    expect(props.onStartBreak).toHaveBeenCalledWith(10);

    fireEvent.click(screen.getByText('matchTracker.customBreak'));
    expect(props.onCustomDurationChange).toHaveBeenCalledWith(10);
    expect(props.onSetActiveModal).toHaveBeenCalledWith('BREAK_SETUP');

    fireEvent.click(screen.getByText('matchTracker.skipTo2ndHalf'));
    expect(props.onStartNextPeriod).toHaveBeenCalledWith(25);

    fireEvent.click(screen.getByTestId('finish-match-btn'));
    expect(props.onFinishMatch).toHaveBeenCalled();
  });

  it('handles break setup and overtime duration controls', () => {
    const breakProps = createProps('BREAK_SETUP');
    const { rerender } = renderWithProviders(<PhaseModals {...breakProps} />);

    fireEvent.click(screen.getByText('-'));
    expect(breakProps.onCustomDurationChange).toHaveBeenCalledWith(9);
    fireEvent.click(screen.getByText('+'));
    expect(breakProps.onCustomDurationChange).toHaveBeenCalledWith(11);
    fireEvent.click(screen.getByTestId('start-break-btn-custom'));
    expect(breakProps.onStartBreak).toHaveBeenCalledWith(10);

    const otProps = createProps('OT_SETUP');
    rerender(<PhaseModals {...otProps} />);
    fireEvent.click(screen.getByText('-'));
    expect(otProps.onCustomDurationChange).toHaveBeenCalledWith(9);
    fireEvent.click(screen.getByText('matchTracker.startOvertime'));
    expect(otProps.onStartNextPeriod).toHaveBeenCalledWith(10);
  });

  it('handles end match choices, closes on backdrop and stops inner clicks', () => {
    const props = createProps('END_MATCH');
    const { container } = renderWithProviders(<PhaseModals {...props} />);

    fireEvent.click(screen.getByTestId('overtime-btn'));
    expect(props.onCustomDurationChange).toHaveBeenCalledWith(5);
    expect(props.onSetActiveModal).toHaveBeenCalledWith('OT_SETUP');

    fireEvent.click(screen.getByTestId('finish-match-btn'));
    expect(props.onFinishMatch).toHaveBeenCalled();

    const panel = container.querySelector('.max-w-md') as HTMLElement;
    fireEvent.click(panel);
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.click(container.firstChild as HTMLElement);
    expect(props.onClose).toHaveBeenCalled();
  });
});
