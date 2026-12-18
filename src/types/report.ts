export const REPORT_STANDARDS = [
  "geolocation",
  "trips",
  "stops",
  "mileage",
  "work_hours",
  "speed",
  "incidents",
  "zones",
] as const;
export type ReportStandard = (typeof REPORT_STANDARDS)[number];

export type ReportFormat = "pdf" | "excel";
export type ReportStatus = "completed" | "generating" | "failed";
export type ScheduledReportStatus = "active" | "suspended";
export type ScheduledFrequency = "daily" | "weekly" | "monthly";

export interface StandardReport {
  id: ReportStandard;
  name: string;
  description: string;
  category: "mobilité" | "activité" | "sécurité" | "système";
}

export interface ReportGenerationPayload {
  organizationId: string;
  reportId: ReportStandard;
  vehicleId: string | null;
  vehicleGroupId: string | null;
  startDate: string;
  endDate: string;
  format: ReportFormat;
}

export interface CustomReportGenerationPayload {
  organizationId: string;
  modelId: string;
}

export type GenerateReportPayload = ReportGenerationPayload | CustomReportGenerationPayload;

export interface ReportHistoryEntry {
  id: string;
  reference: string;
  organizationId: string;
  reportId: ReportStandard | "custom";
  customModelId?: string;
  categories?: string[];
  vehicleId?: string | null;
  vehicleGroupId?: string | null;
  name: string;
  periodStart: string;
  periodEnd: string;
  requester: string;
  generatedAt: string;
  format: ReportFormat;
  status: ReportStatus;
  failureReason: string | null;
}

export interface CustomReportModel {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  categories: string[];
  vehicleId: string | null;
  vehicleGroupId: string | null;
  startDate: string;
  endDate: string;
  format?: ReportFormat;
  createdAt: string;
}

export interface ScheduledReport {
  id: string;
  organizationId: string;
  modelId: ReportStandard;
  name: string;
  frequency: ScheduledFrequency;
  startDate: string;
  executionTime: string;
  recipients: string[];
  channel: "email";
  format: ReportFormat;
  status: ScheduledReportStatus;
}
