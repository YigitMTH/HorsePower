import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { AppState, AppStateStatus, Vibration } from 'react-native';

interface RestTimerControlValue {
    isRunning: boolean;
    startTimer: (seconds: number) => void;
    addSeconds: (deltaSeconds: number) => void;
    stopTimer: () => void;
}

interface RestTimerTickValue {
    remainingSeconds: number;
    totalSeconds: number;
}

const RestTimerControlContext = createContext<RestTimerControlValue | null>(null);
const RestTimerTickContext = createContext<RestTimerTickValue | null>(null);

export function RestTimerProvider({ children }: { children: React.ReactNode }) {
    const [targetEndTime, setTargetEndTime] = useState<number | null>(null);
    const [totalSeconds, setTotalSeconds] = useState<number>(0);
    const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

    const targetEndTimeRef = useRef<number | null>(null);
    targetEndTimeRef.current = targetEndTime;

    const syncRemaining = useCallback(() => {
        const endTime = targetEndTimeRef.current;
        if (endTime === null) {
            setRemainingSeconds(0);
            return;
        }

        const remainingMs = endTime - Date.now();
        const diffSeconds = Math.ceil(remainingMs / 1000);

        if (diffSeconds <= 0) {
            targetEndTimeRef.current = null;
            setTargetEndTime(null);
            setTotalSeconds(0);
            setRemainingSeconds(0);
            if (remainingMs > -5000) {
                Vibration.vibrate([0, 250, 120, 250]);
            }
            return;
        }

        setRemainingSeconds((prev) => (prev === diffSeconds ? prev : diffSeconds));
    }, []);

    useEffect(() => {
        if (targetEndTime === null) return;

        syncRemaining();
        const intervalId = setInterval(syncRemaining, 250);

        const handleAppStateChange = (nextState: AppStateStatus) => {
            if (nextState === 'active') {
                syncRemaining();
            }
        };

        const subscription = AppState.addEventListener('change', handleAppStateChange);

        return () => {
            clearInterval(intervalId);
            subscription.remove();
        };
    }, [targetEndTime, syncRemaining]);

    const startTimer = useCallback((seconds: number) => {
        const safeSeconds = Math.max(5, Math.round(seconds));
        const nextEndTime = Date.now() + safeSeconds * 1000;
        targetEndTimeRef.current = nextEndTime;
        setTotalSeconds(safeSeconds);
        setTargetEndTime(nextEndTime);
        setRemainingSeconds(safeSeconds);
    }, []);

    const addSeconds = useCallback((deltaSeconds: number) => {
        const currentEnd = targetEndTimeRef.current;
        if (currentEnd === null) return;

        const nextEnd = currentEnd + deltaSeconds * 1000;
        const nextRemaining = Math.ceil((nextEnd - Date.now()) / 1000);

        if (nextRemaining <= 0) {
            targetEndTimeRef.current = null;
            setTargetEndTime(null);
            setTotalSeconds(0);
            setRemainingSeconds(0);
            return;
        }

        targetEndTimeRef.current = nextEnd;
        setTargetEndTime(nextEnd);
        if (deltaSeconds > 0) {
            setTotalSeconds((prev) => Math.max(prev + deltaSeconds, nextRemaining));
        }
        setRemainingSeconds(nextRemaining);
    }, []);

    const stopTimer = useCallback(() => {
        targetEndTimeRef.current = null;
        setTargetEndTime(null);
        setTotalSeconds(0);
        setRemainingSeconds(0);
    }, []);

    const isRunning = targetEndTime !== null;

    const controlValue = useMemo<RestTimerControlValue>(
        () => ({
            isRunning,
            startTimer,
            addSeconds,
            stopTimer,
        }),
        [isRunning, startTimer, addSeconds, stopTimer],
    );

    const tickValue = useMemo<RestTimerTickValue>(
        () => ({
            remainingSeconds,
            totalSeconds,
        }),
        [remainingSeconds, totalSeconds],
    );

    return (
        <RestTimerControlContext.Provider value={controlValue}>
            <RestTimerTickContext.Provider value={tickValue}>
                {children}
            </RestTimerTickContext.Provider>
        </RestTimerControlContext.Provider>
    );
}

export function useRestTimerControls(): RestTimerControlValue {
    const ctx = useContext(RestTimerControlContext);
    if (!ctx) {
        throw new Error('useRestTimerControls must be used inside RestTimerProvider');
    }
    return ctx;
}

export function useRestTimerTick(): RestTimerTickValue {
    const ctx = useContext(RestTimerTickContext);
    if (!ctx) {
        throw new Error('useRestTimerTick must be used inside RestTimerProvider');
    }
    return ctx;
}