"use client";

import React, { createContext, useContext } from "react";

interface DashboardRevealState {
  revealReady: boolean;
  revealCycle: number;
}

const DashboardRevealContext = createContext<DashboardRevealState>({
  revealReady: true,
  revealCycle: 0,
});

export function DashboardRevealProvider({
  value,
  children,
}: {
  value: DashboardRevealState;
  children: React.ReactNode;
}) {
  return (
    <DashboardRevealContext.Provider value={value}>
      {children}
    </DashboardRevealContext.Provider>
  );
}

export function useDashboardReveal(): DashboardRevealState {
  return useContext(DashboardRevealContext);
}
