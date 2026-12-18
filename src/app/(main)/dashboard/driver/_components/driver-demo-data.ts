import type { LicenseCategory } from "@/types/driver";

export type DemoDriverStatus = "active" | "inactive" | "suspended";
export type DemoAssignmentType = "principal" | "authorized" | "temporary";

export interface DemoDriver {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  licenseCategories: LicenseCategory[];
  licenseNumber: string;
  licenseIssuedOn: string;
  licenseExpiresOn: string;
  address: string;
  status: DemoDriverStatus;
  organization: string;
  photoName: string | null;
  documentName: string | null;
  mainVehicleId: string | null;
  authorizedVehicleIds: string[];
  summary: {
    trips: number;
    kilometers: number;
    drivingHours: number;
    speeding: number;
    hardBraking: number;
    harshAcceleration: number;
    incidents: number;
  };
}

export interface DemoVehicle {
  id: string;
  registration: string;
  label: string;
  organization: string;
}

export interface DemoAssignment {
  id: string;
  driverId: string;
  vehicleId: string;
  type: DemoAssignmentType;
  startDate: string;
  endDate: string | null;
}

export interface DemoTrip {
  id: string;
  driverId: string;
  vehicleId: string;
  startedAt: string;
  origin: string;
  destination: string;
  kilometers: number;
  durationMinutes: number;
}

export interface DemoDrivingEvent {
  id: string;
  driverId: string | null;
  type: "speeding" | "hard_braking" | "harsh_acceleration" | "incident";
  occurredAt: string;
  location: string;
  details: string;
  severity: "low" | "medium" | "high";
  identificationConfidence: "reliable" | "uncertain";
}

export interface MonthlyDrivingMetric {
  month: string;
  trips: number;
  kilometers: number;
  drivingHours: number;
  speeding: number;
  hardBraking: number;
  harshAcceleration: number;
}

export interface ScoreRules {
  speedingPenalty: number;
  brakingPenalty: number;
  accelerationPenalty: number;
}

export const DEMO_VEHICLES: DemoVehicle[] = [
  { id: "vehicle-1", registration: "AB-123-CD", label: "Toyota Hilux", organization: "Transports Lagune" },
  { id: "vehicle-2", registration: "EF-456-GH", label: "Isuzu D-Max", organization: "Transports Lagune" },
  { id: "vehicle-3", registration: "JK-789-LM", label: "Mitsubishi L200", organization: "Logistique Ivoire" },
  { id: "vehicle-4", registration: "NP-234-QR", label: "Hyundai H-1", organization: "Logistique Ivoire" },
  { id: "vehicle-5", registration: "ST-567-UV", label: "Nissan Navara", organization: "SISBM Démo" },
];

export const INITIAL_DEMO_DRIVERS: DemoDriver[] = [
  {
    id: "driver-1",
    employeeCode: "TR-001",
    firstName: "Koffi",
    lastName: "Yao",
    phone: "+225 07 00 00 00 01",
    email: "koffi.yao@example.test",
    licenseCategories: ["B", "C"],
    licenseNumber: "CI-DEMO-001",
    licenseIssuedOn: "2022-05-14",
    licenseExpiresOn: "2029-05-14",
    address: "Cocody, Abidjan",
    status: "active",
    organization: "Transports Lagune",
    photoName: null,
    documentName: "permis-koffi-yao.pdf",
    mainVehicleId: "vehicle-1",
    authorizedVehicleIds: ["vehicle-2"],
    summary: {
      trips: 86,
      kilometers: 5240,
      drivingHours: 74,
      speeding: 3,
      hardBraking: 5,
      harshAcceleration: 4,
      incidents: 1,
    },
  },
  {
    id: "driver-2",
    employeeCode: "TR-002",
    firstName: "Aïcha",
    lastName: "Koné",
    phone: "+225 05 00 00 00 02",
    email: "aicha.kone@example.test",
    licenseCategories: ["B"],
    licenseNumber: "CI-DEMO-002",
    licenseIssuedOn: "2021-10-02",
    licenseExpiresOn: "2027-01-15",
    address: "Yopougon, Abidjan",
    status: "active",
    organization: "Transports Lagune",
    photoName: null,
    documentName: null,
    mainVehicleId: "vehicle-2",
    authorizedVehicleIds: ["vehicle-1"],
    summary: {
      trips: 64,
      kilometers: 3890,
      drivingHours: 58,
      speeding: 7,
      hardBraking: 3,
      harshAcceleration: 6,
      incidents: 2,
    },
  },
  {
    id: "driver-3",
    employeeCode: "LI-014",
    firstName: "Mamadou",
    lastName: "Diallo",
    phone: "+225 01 00 00 00 03",
    email: "mamadou.diallo@example.test",
    licenseCategories: ["B", "C", "D"],
    licenseNumber: "CI-DEMO-003",
    licenseIssuedOn: "2019-03-22",
    licenseExpiresOn: "2028-03-22",
    address: "Marcory, Abidjan",
    status: "active",
    organization: "Logistique Ivoire",
    photoName: null,
    documentName: "justificatif-diallo.pdf",
    mainVehicleId: "vehicle-3",
    authorizedVehicleIds: ["vehicle-4"],
    summary: {
      trips: 103,
      kilometers: 6720,
      drivingHours: 92,
      speeding: 2,
      hardBraking: 2,
      harshAcceleration: 3,
      incidents: 0,
    },
  },
  {
    id: "driver-4",
    employeeCode: "LI-021",
    firstName: "Aya",
    lastName: "N'Guessan",
    phone: "+225 07 00 00 00 04",
    email: "aya.nguessan@example.test",
    licenseCategories: ["B"],
    licenseNumber: "CI-DEMO-004",
    licenseIssuedOn: "2020-07-09",
    licenseExpiresOn: "2027-07-09",
    address: "Bingerville, Abidjan",
    status: "suspended",
    organization: "Logistique Ivoire",
    photoName: null,
    documentName: null,
    mainVehicleId: null,
    authorizedVehicleIds: [],
    summary: {
      trips: 37,
      kilometers: 1810,
      drivingHours: 29,
      speeding: 8,
      hardBraking: 7,
      harshAcceleration: 6,
      incidents: 3,
    },
  },
  {
    id: "driver-5",
    employeeCode: "SIS-008",
    firstName: "Jean-Marc",
    lastName: "Bamba",
    phone: "+225 05 00 00 00 05",
    email: "jean-marc.bamba@example.test",
    licenseCategories: ["B", "C"],
    licenseNumber: "CI-DEMO-005",
    licenseIssuedOn: "2023-02-11",
    licenseExpiresOn: "2030-02-11",
    address: "Plateau, Abidjan",
    status: "active",
    organization: "SISBM Démo",
    photoName: null,
    documentName: "permis-bamba.pdf",
    mainVehicleId: "vehicle-5",
    authorizedVehicleIds: [],
    summary: {
      trips: 48,
      kilometers: 2760,
      drivingHours: 41,
      speeding: 1,
      hardBraking: 4,
      harshAcceleration: 2,
      incidents: 0,
    },
  },
];

export const INITIAL_DEMO_ASSIGNMENTS: DemoAssignment[] = [
  {
    id: "assignment-1",
    driverId: "driver-1",
    vehicleId: "vehicle-1",
    type: "principal",
    startDate: "2025-02-01",
    endDate: null,
  },
  {
    id: "assignment-2",
    driverId: "driver-1",
    vehicleId: "vehicle-2",
    type: "authorized",
    startDate: "2025-04-15",
    endDate: null,
  },
  {
    id: "assignment-3",
    driverId: "driver-1",
    vehicleId: "vehicle-5",
    type: "temporary",
    startDate: "2024-11-02",
    endDate: "2024-11-18",
  },
  {
    id: "assignment-4",
    driverId: "driver-2",
    vehicleId: "vehicle-2",
    type: "principal",
    startDate: "2025-06-10",
    endDate: null,
  },
  {
    id: "assignment-5",
    driverId: "driver-2",
    vehicleId: "vehicle-1",
    type: "authorized",
    startDate: "2025-06-10",
    endDate: null,
  },
  {
    id: "assignment-6",
    driverId: "driver-3",
    vehicleId: "vehicle-3",
    type: "principal",
    startDate: "2024-08-03",
    endDate: null,
  },
  {
    id: "assignment-7",
    driverId: "driver-3",
    vehicleId: "vehicle-4",
    type: "authorized",
    startDate: "2024-09-01",
    endDate: null,
  },
  {
    id: "assignment-8",
    driverId: "driver-4",
    vehicleId: "vehicle-4",
    type: "principal",
    startDate: "2025-01-12",
    endDate: "2026-10-20",
  },
  {
    id: "assignment-9",
    driverId: "driver-5",
    vehicleId: "vehicle-5",
    type: "principal",
    startDate: "2025-03-06",
    endDate: null,
  },
];

export const INITIAL_DEMO_TRIPS: DemoTrip[] = [
  {
    id: "trip-1",
    driverId: "driver-1",
    vehicleId: "vehicle-1",
    startedAt: "2026-12-16T08:12:00",
    origin: "Cocody",
    destination: "Zone industrielle de Yopougon",
    kilometers: 32,
    durationMinutes: 54,
  },
  {
    id: "trip-2",
    driverId: "driver-1",
    vehicleId: "vehicle-1",
    startedAt: "2026-12-15T14:05:00",
    origin: "Yopougon",
    destination: "Plateau",
    kilometers: 18,
    durationMinutes: 41,
  },
  {
    id: "trip-3",
    driverId: "driver-1",
    vehicleId: "vehicle-2",
    startedAt: "2026-12-14T07:40:00",
    origin: "Cocody",
    destination: "Port autonome",
    kilometers: 24,
    durationMinutes: 49,
  },
  {
    id: "trip-4",
    driverId: "driver-2",
    vehicleId: "vehicle-2",
    startedAt: "2026-12-16T06:55:00",
    origin: "Yopougon",
    destination: "Aéroport",
    kilometers: 27,
    durationMinutes: 62,
  },
  {
    id: "trip-5",
    driverId: "driver-2",
    vehicleId: "vehicle-2",
    startedAt: "2026-12-13T10:20:00",
    origin: "Plateau",
    destination: "Bingerville",
    kilometers: 25,
    durationMinutes: 58,
  },
  {
    id: "trip-6",
    driverId: "driver-3",
    vehicleId: "vehicle-3",
    startedAt: "2026-12-15T09:30:00",
    origin: "Marcory",
    destination: "Grand-Bassam",
    kilometers: 39,
    durationMinutes: 67,
  },
  {
    id: "trip-7",
    driverId: "driver-3",
    vehicleId: "vehicle-3",
    startedAt: "2026-12-12T08:10:00",
    origin: "Grand-Bassam",
    destination: "Marcory",
    kilometers: 38,
    durationMinutes: 63,
  },
  {
    id: "trip-8",
    driverId: "driver-5",
    vehicleId: "vehicle-5",
    startedAt: "2026-12-14T11:25:00",
    origin: "Plateau",
    destination: "Cocody",
    kilometers: 14,
    durationMinutes: 35,
  },
];

export const INITIAL_DEMO_EVENTS: DemoDrivingEvent[] = [
  {
    id: "event-1",
    driverId: "driver-1",
    type: "speeding",
    occurredAt: "2026-12-16T09:42:00",
    location: "Boulevard Mitterrand",
    details: "Vitesse mesurée : 92 km/h, limite : 80 km/h.",
    severity: "medium",
    identificationConfidence: "reliable",
  },
  {
    id: "event-2",
    driverId: "driver-1",
    type: "hard_braking",
    occurredAt: "2026-12-15T16:18:00",
    location: "Carrefour Solibra",
    details: "Décélération brusque détectée.",
    severity: "low",
    identificationConfidence: "reliable",
  },
  {
    id: "event-3",
    driverId: null,
    type: "speeding",
    occurredAt: "2026-12-15T11:06:00",
    location: "Autoroute du Nord",
    details: "Conducteur non confirmé : plusieurs conducteurs autorisés.",
    severity: "high",
    identificationConfidence: "uncertain",
  },
  {
    id: "event-4",
    driverId: "driver-2",
    type: "harsh_acceleration",
    occurredAt: "2026-12-14T08:34:00",
    location: "Yopougon Niangon",
    details: "Accélération brusque détectée.",
    severity: "low",
    identificationConfidence: "reliable",
  },
  {
    id: "event-5",
    driverId: "driver-2",
    type: "incident",
    occurredAt: "2026-12-13T13:21:00",
    location: "Boulevard de Marseille",
    details: "Déclaration à vérifier par le gestionnaire.",
    severity: "medium",
    identificationConfidence: "reliable",
  },
  {
    id: "event-6",
    driverId: "driver-3",
    type: "speeding",
    occurredAt: "2026-12-12T18:12:00",
    location: "Route de Grand-Bassam",
    details: "Vitesse mesurée : 86 km/h, limite : 80 km/h.",
    severity: "low",
    identificationConfidence: "reliable",
  },
  {
    id: "event-7",
    driverId: "driver-4",
    type: "hard_braking",
    occurredAt: "2026-12-11T07:53:00",
    location: "Carrefour Akwaba",
    details: "Freinage brusque détecté, contrôle requis.",
    severity: "high",
    identificationConfidence: "reliable",
  },
  {
    id: "event-8",
    driverId: "driver-5",
    type: "harsh_acceleration",
    occurredAt: "2026-12-10T12:06:00",
    location: "Plateau, avenue Botreau-Roussel",
    details: "Accélération brusque détectée.",
    severity: "low",
    identificationConfidence: "reliable",
  },
];

export const INITIAL_MONTHLY_METRICS: MonthlyDrivingMetric[] = [
  { month: "Juil.", trips: 62, kilometers: 3780, drivingHours: 54, speeding: 5, hardBraking: 7, harshAcceleration: 6 },
  { month: "Août", trips: 69, kilometers: 4160, drivingHours: 59, speeding: 4, hardBraking: 6, harshAcceleration: 5 },
  { month: "Sept.", trips: 74, kilometers: 4510, drivingHours: 64, speeding: 5, hardBraking: 5, harshAcceleration: 4 },
  { month: "Oct.", trips: 71, kilometers: 4320, drivingHours: 61, speeding: 3, hardBraking: 6, harshAcceleration: 5 },
  { month: "Nov.", trips: 82, kilometers: 5010, drivingHours: 70, speeding: 3, hardBraking: 4, harshAcceleration: 4 },
  { month: "Déc.", trips: 86, kilometers: 5240, drivingHours: 74, speeding: 2, hardBraking: 4, harshAcceleration: 3 },
];

export const DEFAULT_SCORE_RULES: ScoreRules = {
  speedingPenalty: 5,
  brakingPenalty: 3,
  accelerationPenalty: 2,
};
