// What the dev panel shows over the pool; it stays as set from run to run.
import { create } from 'zustand';

interface DevView {
  reaches: boolean;
  homes: boolean;
}

export const useDevView = create<DevView>(() => ({ reaches: false, homes: false }));
