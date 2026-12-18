import { mockClone, mockDelay, mockId } from "@/lib/mock";
import type {
  CustomReportModel,
  GenerateReportPayload,
  ReportHistoryEntry,
  ReportStandard,
  ScheduledReport,
  StandardReport,
} from "@/types/report";

const CATALOG: StandardReport[] = [
  { id: "geolocation", name: "Géolocalisation", description: "Positions, dates, heures et lieux des véhicules.", category: "mobilité" },
  { id: "trips", name: "Trajets", description: "Départs, arrivées, itinéraires, distances et durées.", category: "mobilité" },
  { id: "stops", name: "Arrêts et stationnements", description: "Lieux, horaires, durée et fréquence des arrêts.", category: "mobilité" },
  { id: "mileage", name: "Kilométrage et utilisation", description: "Distances parcourues, activité et immobilisations.", category: "activité" },
  { id: "work_hours", name: "Horaires de travail", description: "Démarrages, arrêts, retards et usages hors horaires.", category: "activité" },
  { id: "speed", name: "Excès de vitesse", description: "Vitesses constatées, seuils, lieux et occurrences.", category: "sécurité" },
  { id: "incidents", name: "Incidents et alertes", description: "Types, gravité, localisation, statut et traitement.", category: "sécurité" },
  { id: "zones", name: "Zones géographiques", description: "Entrées, sorties, présences et violations de zones.", category: "système" },
];

let history: ReportHistoryEntry[] = [];
let models: CustomReportModel[] = [];
let schedules: ScheduledReport[] = [];

function reportName(id: ReportStandard): string {
  return CATALOG.find((item) => item.id === id)?.name ?? "Rapport";
}

export const reportService = {
  async catalog(): Promise<StandardReport[]> {
    await mockDelay();
    return mockClone(CATALOG);
  },
  async history(organizationId: string): Promise<ReportHistoryEntry[]> {
    await mockDelay();
    return mockClone(history.filter((item) => item.organizationId === organizationId));
  },
  async generate(payload: GenerateReportPayload): Promise<ReportHistoryEntry> {
    await mockDelay();
    let reportDetails: Pick<
      ReportHistoryEntry,
      | "organizationId"
      | "reportId"
      | "name"
      | "periodStart"
      | "periodEnd"
      | "format"
      | "vehicleId"
      | "vehicleGroupId"
    > &
      Partial<Pick<ReportHistoryEntry, "customModelId" | "categories">>;

    if ("modelId" in payload) {
      const model = models.find(
        (item) => item.id === payload.modelId && item.organizationId === payload.organizationId,
      );
      if (!model) throw new Error("Modèle personnalisé introuvable pour ce client.");
      reportDetails = {
        organizationId: model.organizationId,
        reportId: "custom",
        customModelId: model.id,
        categories: model.categories,
        name: model.name,
        periodStart: model.startDate,
        periodEnd: model.endDate,
        format: model.format ?? "pdf",
        vehicleId: model.vehicleId,
        vehicleGroupId: model.vehicleGroupId,
      };
    } else {
      reportDetails = {
        organizationId: payload.organizationId,
        reportId: payload.reportId,
        name: reportName(payload.reportId),
        periodStart: payload.startDate,
        periodEnd: payload.endDate,
        format: payload.format,
        vehicleId: payload.vehicleId,
        vehicleGroupId: payload.vehicleGroupId,
      };
    }

    if (!reportDetails.periodStart || !reportDetails.periodEnd) {
      throw new Error("Renseignez une période complète.");
    }
    if (reportDetails.periodEnd < reportDetails.periodStart) {
      throw new Error("La date de fin précède la date de début.");
    }

    const entry: ReportHistoryEntry = {
      id: mockId(),
      reference: `RAP-${new Date().getFullYear()}-${String(history.length + 1).padStart(5, "0")}`,
      ...reportDetails,
      requester: "Utilisateur connecté",
      generatedAt: new Date().toISOString(),
      status: "completed",
      failureReason: null,
    };
    history = [entry, ...history];
    return mockClone(entry);
  },
  async models(organizationId: string): Promise<CustomReportModel[]> {
    await mockDelay();
    return mockClone(models.filter((item) => item.organizationId === organizationId));
  },
  async saveModel(payload: Omit<CustomReportModel, "id" | "createdAt">): Promise<CustomReportModel> {
    await mockDelay();
    if (!payload.name.trim()) throw new Error("Le nom du modèle est obligatoire.");
    if (payload.categories.length === 0) throw new Error("Choisissez au moins une catégorie de données.");
    if (!payload.startDate || !payload.endDate) throw new Error("Renseignez une période complète.");
    if (payload.endDate < payload.startDate) throw new Error("La date de fin précède la date de début.");
    const model: CustomReportModel = {
      ...payload,
      id: mockId(),
      name: payload.name.trim(),
      format: payload.format ?? "pdf",
      createdAt: new Date().toISOString(),
    };
    models = [model, ...models];
    return mockClone(model);
  },
  async removeModel(id: string): Promise<void> {
    await mockDelay();
    models = models.filter((item) => item.id !== id);
  },
  async schedules(organizationId: string): Promise<ScheduledReport[]> {
    await mockDelay();
    return mockClone(schedules.filter((item) => item.organizationId === organizationId));
  },
  async saveSchedule(payload: Omit<ScheduledReport, "id">): Promise<ScheduledReport> {
    await mockDelay();
    if (!payload.recipients.length) throw new Error("Ajoutez au moins un destinataire.");
    const schedule: ScheduledReport = { ...payload, id: mockId() };
    schedules = [schedule, ...schedules];
    return mockClone(schedule);
  },
  async setScheduleStatus(id: string, status: ScheduledReport["status"]): Promise<ScheduledReport> {
    await mockDelay();
    const schedule = schedules.find((item) => item.id === id);
    if (!schedule) throw new Error("Programmation introuvable.");
    schedule.status = status;
    return mockClone(schedule);
  },
  async removeSchedule(id: string): Promise<void> {
    await mockDelay();
    schedules = schedules.filter((item) => item.id !== id);
  },
};
