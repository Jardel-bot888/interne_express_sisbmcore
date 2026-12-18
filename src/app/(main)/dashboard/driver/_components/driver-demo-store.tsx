"use client";

import { createContext, type ReactNode, useContext, useState } from "react";

import {
  DEFAULT_SCORE_RULES,
  type DemoAssignment,
  type DemoDriver,
  INITIAL_DEMO_ASSIGNMENTS,
  INITIAL_DEMO_DRIVERS,
  type ScoreRules,
} from "./driver-demo-data";

interface DriverDemoStore {
  drivers: DemoDriver[];
  assignments: DemoAssignment[];
  scoreRules: ScoreRules;
  addDriver: (driver: DemoDriver) => void;
  updateDriver: (driver: DemoDriver) => void;
  addAssignment: (assignment: DemoAssignment) => void;
  setScoreRules: (rules: ScoreRules) => void;
}

const DriverDemoContext = createContext<DriverDemoStore | null>(null);

function dateBefore(date: string): string {
  const previous = new Date(`${date}T00:00:00`);
  previous.setDate(previous.getDate() - 1);
  return `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}-${String(previous.getDate()).padStart(2, "0")}`;
}

export function DriverDemoProvider({ children }: { children: ReactNode }) {
  const [drivers, setDrivers] = useState(INITIAL_DEMO_DRIVERS);
  const [assignments, setAssignments] = useState(INITIAL_DEMO_ASSIGNMENTS);
  const [scoreRules, setScoreRules] = useState(DEFAULT_SCORE_RULES);

  function addAssignment(assignment: DemoAssignment) {
    const becomesCurrent =
      assignment.type !== "authorized" &&
      (!assignment.endDate || assignment.endDate >= new Date().toISOString().slice(0, 10));
    setAssignments((current) => {
      const previousPrimary = becomesCurrent
        ? current.find(
            (item) => item.driverId === assignment.driverId && item.type !== "authorized" && item.endDate === null,
          )
        : undefined;
      const history = previousPrimary
        ? current.map((item) =>
            item.id === previousPrimary.id ? { ...item, endDate: dateBefore(assignment.startDate) } : item,
          )
        : current;
      return [assignment, ...history];
    });

    setDrivers((current) =>
      current.map((driver) => {
        if (driver.id !== assignment.driverId) return driver;
        const authorizedVehicleIds = new Set(driver.authorizedVehicleIds);
        authorizedVehicleIds.add(assignment.vehicleId);
        return {
          ...driver,
          mainVehicleId: becomesCurrent ? assignment.vehicleId : driver.mainVehicleId,
          authorizedVehicleIds: [...authorizedVehicleIds],
        };
      }),
    );
  }

  return (
    <DriverDemoContext.Provider
      value={{
        drivers,
        assignments,
        scoreRules,
        addDriver: (driver) => setDrivers((current) => [driver, ...current]),
        updateDriver: (driver) =>
          setDrivers((current) => current.map((item) => (item.id === driver.id ? driver : item))),
        addAssignment,
        setScoreRules,
      }}
    >
      {children}
    </DriverDemoContext.Provider>
  );
}

export function useDriverDemoStore() {
  const store = useContext(DriverDemoContext);
  if (!store) {
    throw new Error("useDriverDemoStore must be used inside DriverDemoProvider");
  }
  return store;
}
