import React, { useCallback, useMemo, useState } from 'react';
import { LoadingContext } from '../../hooks/useLoading';
import LoadingScreen from '../../components/shared/LoadingScreen';

/** Owns the global loading overlay: pending settings fetch or a manual trigger. */
export const LoadingProvider: React.FC<{
  settingsPending: boolean;
  children: React.ReactNode;
}> = ({ settingsPending, children }) => {
  const [isManualLoading, setIsManualLoading] = useState(false);
  const isLoading = settingsPending || isManualLoading;

  const triggerLoading = useCallback((duration = 600) => {
    setIsManualLoading(true);
    setTimeout(() => setIsManualLoading(false), duration);
  }, []);

  const value = useMemo(
    () => ({ isLoading, setIsLoading: setIsManualLoading, triggerLoading }),
    [isLoading, triggerLoading],
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
      {isLoading && <LoadingScreen />}
    </LoadingContext.Provider>
  );
};
