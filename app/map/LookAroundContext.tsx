"use client";

import { createContext } from "react";

export const LookAroundContext = createContext<(stopId: string) => void>(() => {});
