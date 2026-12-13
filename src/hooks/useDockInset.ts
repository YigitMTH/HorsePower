import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRestTimerControls } from '../context/RestTimerContext';

export const DOCK_HEIGHT = 64;
export const DOCK_EXTRA_GAP = 10;
export const TIMER_BAR_HEIGHT = 44;
export const TIMER_BAR_GAP = 8;

export function useDockInset() {
    const insets = useSafeAreaInsets();
    const { isRunning } = useRestTimerControls();

    const dockBottomOffset = Math.max(insets.bottom, 12) + DOCK_EXTRA_GAP;
    const timerReservation = isRunning ? TIMER_BAR_HEIGHT + TIMER_BAR_GAP : 0;
    const contentBottomPadding =
        dockBottomOffset + DOCK_HEIGHT + timerReservation + 20;

    return {
        topInset: insets.top,
        bottomInset: insets.bottom,
        dockBottomOffset,
        contentBottomPadding,
        isTimerRunning: isRunning,
    };
}