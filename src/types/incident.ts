import type { EventType, GeoLocation, HistoryEntry, PersonRef, Severity } from "./alerting";
import type { Attachment, OrganizationRef } from "./billing";

/**
 * Module 5 — Gestion des incidents (spécifications SuperAdmin §V).
 *
 * Cycle de vie : déclaré → qualification → qualifié → affecté → traitement → résolu → clôturé.
 * Règles : référence unique, transitions historisées, affectation après qualification, résolution
 * documentée et clôture avec résumé client ; toute réouverture est tracée.
 */

export const INCIDENT_STATUSES = [
  "new",
  "qualification",
  "waiting_info",
  "qualified",
  "assigned",
  "in_progress",
  "waiting_intervention",
  "resolved",
  "closed",
  "not_confirmed",
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const INCIDENT_SOURCES = ["alert_center", "client_report", "sisbm_report"] as const;
export type IncidentSource = (typeof INCIDENT_SOURCES)[number];

export const INCIDENT_EVENT_CATEGORIES = ["security", "technical", "system"] as const;
export type IncidentEventCategory = (typeof INCIDENT_EVENT_CATEGORIES)[number];

export const INCIDENT_EVENTS = [
  "sos_button_activated",
  "gsm_jamming_detected",
  "tracker_disconnected",
  "device_tamper_detected",
  "main_power_cut",
  "vehicle_towed",
  "forbidden_zone_entry",
  "authorized_zone_exit",
  "poi_arrival",
  "poi_departure",
  "overspeed",
  "impact_detected",
  "off_hours_driving",
  "harsh_driving",
  "ignition_on",
  "ignition_off",
  "engine_started",
  "engine_stopped",
  "engine_outside_allowed_hours",
  "stop_started",
  "prolonged_stop",
  "unauthorized_stop",
  "vehicle_battery_low",
  "abnormal_supply_voltage",
  "gps_satellite_signal_lost",
  "gps_unavailable",
  "gps_antenna_disconnected",
  "gsm_communication_lost",
  "tracker_offline",
  "server_communication_lost",
  "technical_visit_due",
  "preventive_maintenance_due",
  "inspection_overdue",
  "oil_change_due",
  "vehicle_used_outside_hours",
  "vehicle_inactive_days",
  "supervision_tracker_offline",
  "data_loss",
  "transmission_error",
  "remote_command_failed",
  "other_event",
] as const;
export type IncidentEvent = (typeof INCIDENT_EVENTS)[number];

export const INCIDENT_EVENTS_BY_CATEGORY: Record<IncidentEventCategory, readonly IncidentEvent[]> = {
  security: [
    "sos_button_activated",
    "gsm_jamming_detected",
    "device_tamper_detected",
    "main_power_cut",
    "vehicle_towed",
    "forbidden_zone_entry",
    "authorized_zone_exit",
    "poi_arrival",
    "poi_departure",
    "overspeed",
    "impact_detected",
    "harsh_driving",
    "stop_started",
    "prolonged_stop",
    "unauthorized_stop",
  ],
  technical: [
    "tracker_disconnected",
    "vehicle_battery_low",
    "abnormal_supply_voltage",
    "gps_satellite_signal_lost",
    "gps_unavailable",
    "gps_antenna_disconnected",
    "gsm_communication_lost",
    "tracker_offline",
    "server_communication_lost",
    "technical_visit_due",
    "preventive_maintenance_due",
    "inspection_overdue",
    "oil_change_due",
  ],
  system: [
    "off_hours_driving",
    "ignition_on",
    "ignition_off",
    "engine_started",
    "engine_stopped",
    "engine_outside_allowed_hours",
    "vehicle_used_outside_hours",
    "vehicle_inactive_days",
    "supervision_tracker_offline",
    "data_loss",
    "transmission_error",
    "remote_command_failed",
    "other_event",
  ],
};

/** Nature opérationnelle retenue pour le dossier incident. */
export const INCIDENT_TYPES = [
  "theft",
  "accident",
  "sos",
  "tamper",
  "device_failure",
  "connectivity",
  "speeding",
  "unauthorized_use",
  "dangerous_driving",
  "immobilization",
  "maintenance",
  "supervision",
  "other",
] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

export const INCIDENT_CLASSIFICATION_BY_ALERT_EVENT: Record<
  EventType,
  { eventCategory: IncidentEventCategory; event: IncidentEvent; incidentType: IncidentType }
> = {
  sos: { eventCategory: "security", event: "sos_button_activated", incidentType: "sos" },
  jamming: { eventCategory: "security", event: "gsm_jamming_detected", incidentType: "theft" },
  disconnection: { eventCategory: "technical", event: "tracker_offline", incidentType: "connectivity" },
  power_cut: { eventCategory: "security", event: "main_power_cut", incidentType: "tamper" },
  tamper: { eventCategory: "security", event: "device_tamper_detected", incidentType: "tamper" },
  towing: { eventCategory: "security", event: "vehicle_towed", incidentType: "theft" },
  geofence_entry: { eventCategory: "security", event: "forbidden_zone_entry", incidentType: "unauthorized_use" },
  geofence_exit: { eventCategory: "security", event: "authorized_zone_exit", incidentType: "unauthorized_use" },
  poi_arrival: { eventCategory: "security", event: "poi_arrival", incidentType: "other" },
  poi_departure: { eventCategory: "security", event: "poi_departure", incidentType: "other" },
  overspeed: { eventCategory: "security", event: "overspeed", incidentType: "speeding" },
  schedule_violation: {
    eventCategory: "system",
    event: "vehicle_used_outside_hours",
    incidentType: "unauthorized_use",
  },
  harsh_driving: { eventCategory: "security", event: "harsh_driving", incidentType: "dangerous_driving" },
  engine_start: { eventCategory: "system", event: "engine_started", incidentType: "other" },
  engine_stop: { eventCategory: "system", event: "engine_stopped", incidentType: "other" },
  prolonged_stop: { eventCategory: "security", event: "prolonged_stop", incidentType: "immobilization" },
};

/** Files d'affectation quand aucun responsable nominatif n'est désigné. */
export const INCIDENT_QUEUES = ["Support niveau 1", "Support technique", "Sécurité / SOC", "Service client"] as const;

export const CLIENT_INCIDENT_NATURES = [
  { value: "vehicle_not_visible", label: "Véhicule non visible sur la carte" },
  { value: "data_not_updated", label: "Informations du véhicule non actualisées" },
  { value: "incorrect_position", label: "Position affichée incorrecte" },
  { value: "remote_command_failed", label: "Commande à distance sans effet" },
  { value: "starting_difficulty", label: "Difficulté de démarrage après une commande" },
  { value: "possible_damage", label: "Véhicule ou équipement apparemment endommagé" },
  { value: "other", label: "Autre problème" },
] as const;

export type ClientIncidentNature = (typeof CLIENT_INCIDENT_NATURES)[number]["value"];
export type ClientIncidentStatus = "analysis" | "processing" | "treated";

export interface ClientIncidentDeclaration {
  nature: ClientIncidentNature;
  reporterName: string;
  reporterContact: string;
}

export interface CreateClientIncidentPayload {
  organizationId: string;
  vehicleId: string;
  vehicleRegistration: string;
  occurredAt: string;
  nature: ClientIncidentNature;
  description: string;
  reporterName: string;
  reporterContact: string;
}

export interface ClientIncidentReport extends CreateClientIncidentPayload {
  id: string;
  reference: string;
  status: ClientIncidentStatus;
  submittedAt: string;
  clientSummary?: string | null;
  clientUpdates?: Array<{ id: string; at: string; text: string }>;
}

export interface IncidentComment {
  id: string;
  at: string;
  author: string;
  text: string;
  visibility: "internal" | "client";
}

export interface IncidentAction {
  id: string;
  at: string;
  author: string;
  /** Intervention réalisée : appel client, envoi technicien, coupure moteur… */
  text: string;
  result?: string;
}

export interface IncidentAttachment extends Attachment {
  visibility: "internal" | "client";
}

export interface Incident {
  id: string;
  /** INC-AAAA-NNNNN, unique. */
  reference: string;
  organizationId: string;
  organization: OrganizationRef;
  vehicleId: string | null;
  vehicle: { id: string; registration: string; label: string | null } | null;
  driver: PersonRef | null;
  eventCategory: IncidentEventCategory;
  event: IncidentEvent;
  incidentType: IncidentType;
  priority: Severity;
  occurredAt: string;
  description: string;
  source: IncidentSource;
  alertIds: string[];
  location: GeoLocation | null;
  attachments: IncidentAttachment[];
  status: IncidentStatus;
  declaration?: ClientIncidentDeclaration;
  incidentName?: string | null;
  analyzedAt?: string | null;
  assignedAt?: string | null;
  targetAt?: string | null;
  resourcesNeeded?: string | null;
  diagnosticReport?: string | null;
  solutionApplied?: string | null;
  resolvedAt?: string | null;
  testResults?: string | null;
  rootCause?: string | null;
  preventiveMeasure?: string | null;
  closureReason?: string | null;
  clientSummary?: string | null;
  assignee: PersonRef | null;
  queue: string | null;
  escalationLevel: number;
  comments: IncidentComment[];
  actions: IncidentAction[];
  history: HistoryEntry[];
  resolutionReport: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export function isIncidentQualified(incident: Pick<Incident, "analyzedAt" | "status">): boolean {
  return Boolean(
    incident.analyzedAt ??
      ["qualified", "assigned", "in_progress", "waiting_intervention", "resolved", "closed"].includes(incident.status),
  );
}

export function isIncidentAwaitingQualification(incident: Pick<Incident, "analyzedAt" | "status">): boolean {
  return (
    !isIncidentQualified(incident) &&
    ["new", "qualification", "waiting_info"].includes(incident.status)
  );
}

export type IncidentPanel = "all" | "unqualified" | "processing" | "completed";

export interface IncidentListParams {
  page?: number;
  perPage?: number;
  search?: string;
  organizationId?: string;
  status?: IncidentStatus | "open";
  priority?: Severity;
  eventCategory?: IncidentEventCategory;
  vehicleId?: string;
  assigneeId?: string;
  source?: IncidentSource;
  panel?: IncidentPanel;
  from?: string;
  to?: string;
}

export interface IncidentStats {
  total: number;
  new: number;
  qualification: number;
  waitingInfo: number;
  qualified: number;
  critical: number;
  assigned: number;
  inProgress: number;
  waitingIntervention: number;
  resolved: number;
  closed: number;
  notConfirmed: number;
  processing: number;
  completed: number;
  sourceCounts: Record<
    IncidentSource,
    { total: number; unqualified: number; qualified: number; processing: number; completed: number }
  >;
  unqualified: number;
  qualifiedTotal: number;
}

export interface CreateIncidentPayload {
  organizationId: string;
  vehicleId: string;
  driver?: PersonRef | null;
  eventCategory?: IncidentEventCategory;
  event?: IncidentEvent;
  incidentType?: IncidentType;
  priority?: Severity;
  occurredAt: string;
  description: string;
  source: "sisbm_report";
  declaration: ClientIncidentDeclaration;
  alertIds: string[];
  location?: GeoLocation | null;
  attachments: IncidentAttachment[];
}

export interface IncidentQualificationPayload {
  incidentName: string;
  eventCategory: IncidentEventCategory;
  event: IncidentEvent;
  incidentType: IncidentType;
  priority: Severity;
  description: string;
  analyzedAt: string;
}

export interface IncidentAssignmentPayload {
  assignee: PersonRef | null;
  queue: string | null;
  assignedAt: string;
  targetAt: string;
  priority: Severity;
}

export interface IncidentInterventionPayload {
  at: string;
  text: string;
  result: string;
  resourcesNeeded: string;
}

export interface IncidentResolutionPayload {
  solutionApplied: string;
  resolvedAt: string;
  testResults: string;
  rootCause: string;
  preventiveMeasure: string;
}

export interface IncidentClosurePayload {
  reason: string;
  clientSummary: string;
}
