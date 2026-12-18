import type { ClientIncidentReport, CreateClientIncidentPayload } from "@/types/incident";
import { incidentService } from "@/services/incident.service";

export {
  CLIENT_INCIDENT_NATURES,
  type ClientIncidentNature,
  type ClientIncidentReport,
  type ClientIncidentStatus,
  type CreateClientIncidentPayload,
} from "@/types/incident";

export const clientIncidentService = {
  async list(organizationId: string): Promise<ClientIncidentReport[]> {
    return incidentService.listClientReports(organizationId);
  },

  async create(payload: CreateClientIncidentPayload): Promise<ClientIncidentReport> {
    return incidentService.createClientReport(payload);
  },
};
