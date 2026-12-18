import { severityMeta } from "@/components/alerting-labels";
import { mockClone, mockDelay, mockId, mockNow, mockPaginate } from "@/lib/mock";
import type { Severity } from "@/types/alerting";
import { ApiError, type Paginated } from "@/types/api";
import {
  CLIENT_INCIDENT_NATURES,
  INCIDENT_CLASSIFICATION_BY_ALERT_EVENT,
  INCIDENT_EVENTS_BY_CATEGORY,
  isIncidentAwaitingQualification,
  isIncidentQualified,
} from "@/types/incident";
import type {
  ClientIncidentReport,
  ClientIncidentStatus,
  IncidentAssignmentPayload,
  IncidentClosurePayload,
  IncidentInterventionPayload,
  CreateClientIncidentPayload,
  CreateIncidentPayload,
  Incident,
  IncidentListParams,
  IncidentQualificationPayload,
  IncidentResolutionPayload,
  IncidentSource,
  IncidentStats,
  IncidentStatus,
} from "@/types/incident";

import { alertingDb, alertingService, historyEntry } from "./alerting.service";
import { vehicleService } from "./vehicle.service";

/**
 * Gestion des incidents — SERVICE SIMULÉ (routes attendues : /admin/incidents/*).
 *
 * Règles (§V.5) appliquées ici, à reprendre côté serveur :
 *  - référence unique INC-AAAA-NNNNN ;
 *  - plusieurs alertes par incident ;
 *  - l'affectation d'un incident qualifié exige un responsable OU une file ;
 *  - tout changement de statut est historisé ;
 *  - résolution et clôture exigent leurs formulaires dédiés et un résumé client ;
 *  - un incident critique peut être escaladé ;
 *  - un incident terminé n'est plus modifiable sans réouverture tracée (avec motif).
 */

const ACTOR = "Vous (démo)";
const TERMINAL_STATUSES: IncidentStatus[] = ["resolved", "closed", "not_confirmed"];

let incidents: Incident[] | null = null;
let seq = 0;
let seeding: Promise<Incident[]> | null = null;

const ALLOWED: Record<IncidentStatus, IncidentStatus[]> = {
  new: ["qualification", "waiting_info", "not_confirmed"],
  qualification: ["waiting_info", "qualified", "not_confirmed"],
  waiting_info: ["qualification", "qualified", "not_confirmed"],
  qualified: ["assigned", "waiting_info", "not_confirmed"],
  assigned: ["in_progress", "waiting_intervention", "waiting_info"],
  in_progress: ["waiting_intervention", "waiting_info", "resolved"],
  waiting_intervention: ["in_progress", "resolved", "waiting_info"],
  resolved: ["closed", "in_progress"],
  closed: [],
  not_confirmed: [],
};

function nextRef(): string {
  seq += 1;
  return `INC-${new Date().getFullYear()}-${String(seq).padStart(5, "0")}`;
}

async function db(): Promise<Incident[]> {
  if (incidents) return incidents;
  seeding ??= (async () => {
    const s = await alertingDb();
    const list: Incident[] = [];
    // Incidents de démonstration nés des alertes critiques.
    const critical = s.alerts.filter((a) => a.severity === "critical").slice(0, 7);
    const statuses: IncidentStatus[] = [
      "new",
      "assigned",
      "in_progress",
      "waiting_intervention",
      "resolved",
      "closed",
      "in_progress",
    ];
    critical.forEach((a, i) => {
      const status = statuses[i % statuses.length];
      const classification = INCIDENT_CLASSIFICATION_BY_ALERT_EVENT[a.eventType];
      const incident: Incident = {
        id: mockId(),
        reference: nextRef(),
        organizationId: a.organizationId,
        organization: a.organization,
        vehicleId: a.vehicleId,
        vehicle: a.vehicle,
        driver: null,
        ...classification,
        priority: "critical",
        occurredAt: a.occurredAt,
        description: `Incident ouvert automatiquement suite à l'alerte ${a.reference} (${a.ruleName ?? "événement GPS"}).`,
        source: "alert_center",
        alertIds: [a.id],
        location: a.location,
        attachments: [],
        status,
        assignee: status === "new" ? null : { id: "support", name: "Support niveau 1" },
        queue: status === "new" ? "Sécurité / SOC" : null,
        escalationLevel: i % 3 === 0 ? 1 : 0,
        comments: [],
        actions:
          status === "new"
            ? []
            : [
                {
                  id: mockId(),
                  at: a.occurredAt,
                  author: "Support niveau 1",
                  text: "Appel du client pour vérification.",
                },
              ],
        history: [historyEntry("Création", "Incident créé par le moteur de règles.", "Système", a.occurredAt)],
        resolutionReport:
          status === "resolved" || status === "closed" ? "Fausse alerte : intervention du garagiste." : null,
        createdAt: a.occurredAt,
        updatedAt: a.occurredAt,
        closedAt: status === "closed" ? a.occurredAt : null,
      };
      list.push(incident);
      a.incidentId = incident.id;
      a.incidentReference = incident.reference;
      if (a.status !== "resolved") a.status = "escalated";
    });
    return list;
  })();
  incidents = await seeding;
  return incidents;
}

async function find(id: string): Promise<Incident> {
  const inc = (await db()).find((i) => i.id === id);
  if (!inc) throw new ApiError(404, "E_NOT_FOUND", "Incident introuvable.");
  return inc;
}

function assertEditable(inc: Incident) {
  if (inc.status === "closed" || inc.status === "not_confirmed") {
    throw new ApiError(409, "E_INCIDENT_CLOSED", "Incident terminé : rouvrez-le (avec motif) pour le modifier.");
  }
}

function touch(inc: Incident, action: string, description: string) {
  inc.updatedAt = mockNow();
  inc.history.push(historyEntry(action, description));
}

const STATUS_LABEL: Record<IncidentStatus, string> = {
  new: "Déclaré",
  qualification: "En qualification",
  waiting_info: "En attente d'informations",
  qualified: "Qualifié",
  assigned: "Assigné",
  in_progress: "En cours",
  waiting_intervention: "En attente d'intervention",
  resolved: "Résolu",
  closed: "Clôturé",
  not_confirmed: "Non confirmé / sans suite",
};

function clientStatus(status: IncidentStatus): ClientIncidentStatus {
  if (status === "new" || status === "qualification" || status === "waiting_info") return "analysis";
  if (status === "resolved" || status === "closed" || status === "not_confirmed") return "treated";
  return "processing";
}

function toClientReport(incident: Incident): ClientIncidentReport {
  if (incident.source !== "client_report" || !incident.declaration || !incident.vehicle) {
    throw new ApiError(500, "E_INCIDENT_DATA", "Déclaration client incomplète.");
  }
  return {
    id: incident.id,
    reference: incident.reference,
    organizationId: incident.organizationId,
    vehicleId: incident.vehicle.id,
    vehicleRegistration: incident.vehicle.registration,
    occurredAt: incident.occurredAt,
    nature: incident.declaration.nature,
    description: incident.description,
    reporterName: incident.declaration.reporterName,
    reporterContact: incident.declaration.reporterContact,
    status: clientStatus(incident.status),
    submittedAt: incident.createdAt,
    clientSummary: incident.status === "closed" ? (incident.clientSummary ?? null) : null,
    clientUpdates: incident.comments
      .filter((comment) => comment.visibility === "client")
      .map(({ id, at, text }) => ({ id, at, text })),
  };
}

export const incidentService = {
  async list(params: IncidentListParams = {}): Promise<Paginated<Incident>> {
    await mockDelay();
    const q = params.search?.toLowerCase();
    const rows = (await db())
      .filter(
        (i) =>
          (!params.organizationId || i.organizationId === params.organizationId) &&
          (!params.status ||
            (params.status === "open"
              ? i.status !== "resolved" && i.status !== "closed" && i.status !== "not_confirmed"
              : i.status === params.status)) &&
          (!params.priority || i.priority === params.priority) &&
          (!params.eventCategory || i.eventCategory === params.eventCategory) &&
          (!params.vehicleId || i.vehicleId === params.vehicleId) &&
          (!params.assigneeId || i.assignee?.id === params.assigneeId) &&
          (!params.source || i.source === params.source) &&
          (!params.panel ||
            params.panel === "all" ||
            (params.panel === "unqualified" && isIncidentAwaitingQualification(i)) ||
            (params.panel === "processing" && isIncidentQualified(i) && !TERMINAL_STATUSES.includes(i.status)) ||
            (params.panel === "completed" && TERMINAL_STATUSES.includes(i.status))) &&
          (!params.from || i.createdAt.slice(0, 10) >= params.from) &&
          (!params.to || i.createdAt.slice(0, 10) <= params.to) &&
          (!q ||
            i.reference.toLowerCase().includes(q) ||
            i.organization.name.toLowerCase().includes(q) ||
            (i.vehicle?.registration.toLowerCase().includes(q) ?? false)),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return mockPaginate(rows, params);
  },

  async stats(organizationId?: string): Promise<IncidentStats> {
    await mockDelay(150);
    const all = (await db()).filter((i) => !organizationId || i.organizationId === organizationId);
    const count = (status: IncidentStatus) => all.filter((i) => i.status === status).length;
    const sourceCounts = (source: IncidentSource) => {
      const sourceIncidents = all.filter((incident) => incident.source === source);
      return {
        total: sourceIncidents.length,
        unqualified: sourceIncidents.filter(isIncidentAwaitingQualification).length,
        qualified: sourceIncidents.filter(isIncidentQualified).length,
        processing: sourceIncidents.filter(
          (incident) => isIncidentQualified(incident) && !TERMINAL_STATUSES.includes(incident.status),
        ).length,
        completed: sourceIncidents.filter((incident) => TERMINAL_STATUSES.includes(incident.status)).length,
      };
    };
    return {
      total: all.length,
      new: count("new"),
      qualification: count("qualification"),
      waitingInfo: count("waiting_info"),
      qualified: count("qualified"),
      critical: all.filter(
        (i) =>
          i.priority === "critical" && i.status !== "resolved" && i.status !== "closed" && i.status !== "not_confirmed",
      ).length,
      assigned: count("assigned"),
      inProgress: count("in_progress"),
      waitingIntervention: count("waiting_intervention"),
      resolved: count("resolved"),
      closed: count("closed"),
      notConfirmed: count("not_confirmed"),
      processing: all.filter(
        (incident) => isIncidentQualified(incident) && !TERMINAL_STATUSES.includes(incident.status),
      ).length,
      completed: all.filter((incident) => TERMINAL_STATUSES.includes(incident.status)).length,
      sourceCounts: {
        client_report: sourceCounts("client_report"),
        sisbm_report: sourceCounts("sisbm_report"),
        alert_center: sourceCounts("alert_center"),
      },
      unqualified: all.filter(isIncidentAwaitingQualification).length,
      qualifiedTotal: all.filter(isIncidentQualified).length,
    };
  },

  async listClientReports(organizationId: string): Promise<ClientIncidentReport[]> {
    await mockDelay(150);
    if (!organizationId.trim()) throw new ApiError(422, "E_VALIDATION", "Client manquant.");
    return mockClone(
      (await db())
        .filter(
          (incident) =>
            incident.organizationId === organizationId && incident.source === "client_report" && incident.declaration,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(toClientReport),
    );
  },

  async get(id: string): Promise<Incident> {
    await mockDelay(150);
    return mockClone(await find(id));
  },

  async create(payload: CreateIncidentPayload): Promise<Incident> {
    await mockDelay();
    if (!payload.description.trim()) throw new ApiError(422, "E_VALIDATION", "Description obligatoire.");
    if (payload.description.trim().length > 2000) {
      throw new ApiError(422, "E_VALIDATION", "La description ne peut pas dépasser 2 000 caractères.");
    }
    if (!CLIENT_INCIDENT_NATURES.some((item) => item.value === payload.declaration.nature)) {
      throw new ApiError(422, "E_VALIDATION", "Choisissez la nature du constat.");
    }
    if (!payload.declaration.reporterName.trim() || !payload.declaration.reporterContact.trim()) {
      throw new ApiError(422, "E_VALIDATION", "Renseignez le nom et les coordonnées du déclarant.");
    }
    const occurredAt = new Date(payload.occurredAt);
    if (!Number.isFinite(occurredAt.getTime()) || occurredAt.getTime() > Date.now()) {
      throw new ApiError(422, "E_VALIDATION", "La date du constat doit être valide et ne pas être future.");
    }

    const [s, vehicle, allIncidents] = await Promise.all([alertingDb(), vehicleService.get(payload.vehicleId), db()]);
    const org = s.orgs.find((o) => o.id === payload.organizationId);
    if (!org) throw new ApiError(422, "E_VALIDATION", "Client inconnu.");
    if (vehicle.organizationId !== payload.organizationId) {
      throw new ApiError(422, "E_VALIDATION", "Le véhicule n’appartient pas à ce client.");
    }
    const alerts = payload.alertIds.map((id) => s.alerts.find((a) => a.id === id));
    if (alerts.some((alert) => !alert)) throw new ApiError(422, "E_VALIDATION", "Une alerte associée est introuvable.");
    if (alerts.some((alert) => alert?.organizationId !== payload.organizationId)) {
      throw new ApiError(422, "E_VALIDATION", "Une alerte associée n’appartient pas à ce client.");
    }
    const alert = alerts[0];
    if (alerts.some((item) => item?.vehicleId && item.vehicleId !== vehicle.id)) {
      throw new ApiError(422, "E_VALIDATION", "Une alerte associée concerne un autre véhicule.");
    }
    const classification = alert
      ? INCIDENT_CLASSIFICATION_BY_ALERT_EVENT[alert.eventType]
      : {
          eventCategory: payload.eventCategory ?? "system",
          event: payload.event ?? "other_event",
          incidentType: payload.incidentType ?? "other",
        };
    const now = mockNow();
    const incident: Incident = {
      id: mockId(),
      reference: nextRef(),
      organizationId: org.id,
      organization: org,
      vehicleId: vehicle.id,
      vehicle: { id: vehicle.id, registration: vehicle.registration, label: vehicle.label },
      driver: payload.driver ?? null,
      ...classification,
      priority: payload.priority ?? alert?.severity ?? "medium",
      occurredAt: occurredAt.toISOString(),
      description: payload.description.trim(),
      source: "sisbm_report",
      alertIds: payload.alertIds,
      location: payload.location ?? alert?.location ?? null,
      attachments: payload.attachments,
      status: "new",
      declaration: {
        nature: payload.declaration.nature,
        reporterName: payload.declaration.reporterName.trim(),
        reporterContact: payload.declaration.reporterContact.trim(),
      },
      assignee: null,
      queue: null,
      escalationLevel: 0,
      comments: [],
      actions: [],
      history: [
        historyEntry(
          "Déclaration reçue",
          `Constat soumis par ${payload.declaration.reporterName.trim()} (${payload.declaration.reporterContact.trim()}).`,
          payload.declaration.reporterName.trim(),
          now,
        ),
      ],
      resolutionReport: null,
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    allIncidents.unshift(incident);
    if (payload.alertIds.length > 0) await alertingService.linkIncident(payload.alertIds, incident);
    return mockClone(incident);
  },

  async createClientReport(payload: CreateClientIncidentPayload): Promise<ClientIncidentReport> {
    await mockDelay();
    if (!payload.description.trim()) throw new ApiError(422, "E_VALIDATION", "Description obligatoire.");
    if (payload.description.trim().length > 2000) {
      throw new ApiError(422, "E_VALIDATION", "La description ne peut pas dépasser 2 000 caractères.");
    }
    if (!CLIENT_INCIDENT_NATURES.some((item) => item.value === payload.nature)) {
      throw new ApiError(422, "E_VALIDATION", "Choisissez la nature du constat.");
    }
    if (!payload.reporterName.trim() || !payload.reporterContact.trim()) {
      throw new ApiError(422, "E_VALIDATION", "Renseignez le nom et les coordonnées du déclarant.");
    }
    const occurredAt = new Date(payload.occurredAt);
    if (!Number.isFinite(occurredAt.getTime()) || occurredAt.getTime() > Date.now()) {
      throw new ApiError(422, "E_VALIDATION", "La date du constat doit être valide et ne pas être future.");
    }

    const [s, vehicle] = await Promise.all([alertingDb(), vehicleService.get(payload.vehicleId)]);
    const organization = s.orgs.find((item) => item.id === payload.organizationId);
    if (!organization) throw new ApiError(422, "E_VALIDATION", "Client inconnu.");
    if (vehicle.organizationId !== payload.organizationId) {
      throw new ApiError(422, "E_VALIDATION", "Le véhicule n’appartient pas à ce client.");
    }

    const now = mockNow();
    const incident: Incident = {
      id: mockId(),
      reference: nextRef(),
      organizationId: organization.id,
      organization,
      vehicleId: vehicle.id,
      vehicle: { id: vehicle.id, registration: vehicle.registration, label: vehicle.label },
      driver: null,
      eventCategory: "system",
      event: "other_event",
      incidentType: "other",
      priority: "medium",
      occurredAt: occurredAt.toISOString(),
      description: payload.description.trim(),
      source: "client_report",
      alertIds: [],
      location: null,
      attachments: [],
      status: "new",
      declaration: {
        nature: payload.nature,
        reporterName: payload.reporterName.trim(),
        reporterContact: payload.reporterContact.trim(),
      },
      assignee: null,
      queue: null,
      escalationLevel: 0,
      comments: [],
      actions: [],
      history: [
        historyEntry(
          "Déclaration reçue",
          `Constat soumis par ${payload.reporterName.trim()} (${payload.reporterContact.trim()}).`,
          payload.reporterName.trim(),
          now,
        ),
      ],
      resolutionReport: null,
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    (await db()).unshift(incident);
    return toClientReport(incident);
  },

  async qualify(id: string, payload: IncidentQualificationPayload): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    if (!["new", "qualification", "waiting_info"].includes(inc.status)) {
      throw new ApiError(409, "E_TRANSITION", "Seule une déclaration en cours d’analyse peut être qualifiée.");
    }
    if (
      !payload.incidentName.trim() ||
      !payload.description.trim() ||
      !payload.analyzedAt ||
      !INCIDENT_EVENTS_BY_CATEGORY[payload.eventCategory].includes(payload.event)
    ) {
      throw new ApiError(422, "E_VALIDATION", "Complétez les informations obligatoires de qualification.");
    }
    const analyzedAt = new Date(payload.analyzedAt);
    if (!Number.isFinite(analyzedAt.getTime())) {
      throw new ApiError(422, "E_VALIDATION", "La date d’analyse est invalide.");
    }
    const before = inc.status;
    inc.incidentName = payload.incidentName.trim();
    inc.eventCategory = payload.eventCategory;
    inc.event = payload.event;
    inc.incidentType = payload.incidentType;
    inc.priority = payload.priority;
    inc.description = payload.description.trim();
    inc.analyzedAt = analyzedAt.toISOString();
    inc.status = "qualified";
    touch(inc, "Qualification", `${STATUS_LABEL[before]} → Qualifié : ${inc.incidentName}.`);
    return mockClone(inc);
  },

  async assign(id: string, payload: IncidentAssignmentPayload): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    if (inc.status !== "qualified" && inc.status !== "assigned") {
      throw new ApiError(409, "E_TRANSITION", "Seul un incident qualifié peut être affecté.");
    }
    if (!payload.assignee && !payload.queue)
      throw new ApiError(422, "E_VALIDATION", "Désignez un responsable ou une file.");
    const assignedAt = new Date(payload.assignedAt);
    const targetAt = new Date(payload.targetAt);
    if (!Number.isFinite(assignedAt.getTime()) || !Number.isFinite(targetAt.getTime()) || targetAt < assignedAt) {
      throw new ApiError(422, "E_VALIDATION", "Renseignez des dates d’affectation et de délai cible valides.");
    }
    inc.assignee = payload.assignee;
    inc.queue = payload.queue;
    inc.assignedAt = assignedAt.toISOString();
    inc.targetAt = targetAt.toISOString();
    inc.priority = payload.priority;
    const before = inc.status;
    inc.status = "assigned";
    touch(
      inc,
      "Assignation",
      `${STATUS_LABEL[before]} → Assigné : ${payload.assignee?.name ?? payload.queue}, délai cible ${targetAt.toLocaleDateString("fr-FR")}.`,
    );
    return mockClone(inc);
  },

  async setPriority(id: string, priority: Severity): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    const before = inc.priority;
    inc.priority = priority;
    touch(inc, "Priorité", `Priorité : ${severityMeta[before].label} → ${severityMeta[priority].label}.`);
    return mockClone(inc);
  },

  /** Changement de statut ; « closed » exige un compte rendu. */
  async setStatus(id: string, status: IncidentStatus, note?: string): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    if (!ALLOWED[inc.status].includes(status)) {
      throw new ApiError(
        409,
        "E_TRANSITION",
        `Passage impossible de « ${STATUS_LABEL[inc.status]} » à « ${STATUS_LABEL[status]} ».`,
      );
    }
    if (status === "assigned" && !inc.assignee)
      throw new ApiError(422, "E_VALIDATION", "Assignez d'abord un responsable.");
    if ((status === "not_confirmed" || status === "waiting_info") && (note?.trim().length ?? 0) < 5) {
      throw new ApiError(
        422,
        "E_REASON_REQUIRED",
        status === "not_confirmed"
          ? "Le motif de rejet est obligatoire (5 caractères minimum)."
          : "Précisez les informations attendues (5 caractères minimum).",
      );
    }
    if (status === "resolved" || status === "closed") {
      throw new ApiError(422, "E_WORKFLOW_REQUIRED", "Utilisez le formulaire de résolution ou de clôture.");
    }
    const before = inc.status;
    inc.status = status;
    touch(inc, "Statut", `${STATUS_LABEL[before]} → ${STATUS_LABEL[status]}${note ? ` : ${note}` : ""}`);
    return mockClone(inc);
  },

  async recordIntervention(id: string, payload: IncidentInterventionPayload): Promise<Incident> {
    await mockDelay(200);
    const inc = await find(id);
    assertEditable(inc);
    if (!["assigned", "in_progress", "waiting_intervention"].includes(inc.status)) {
      throw new ApiError(409, "E_TRANSITION", "L’incident doit être affecté avant d’enregistrer une intervention.");
    }
    if (!payload.text.trim() || !payload.result.trim() || !payload.at) {
      throw new ApiError(422, "E_VALIDATION", "Renseignez la date, l’action réalisée et son résultat.");
    }
    const at = new Date(payload.at);
    if (!Number.isFinite(at.getTime()))
      throw new ApiError(422, "E_VALIDATION", "La date de l’intervention est invalide.");
    if (!inc.assignee && !inc.queue)
      throw new ApiError(422, "E_VALIDATION", "Affectez un intervenant avant l’intervention.");
    inc.actions.push({
      id: mockId(),
      at: at.toISOString(),
      author: inc.assignee?.name ?? inc.queue ?? ACTOR,
      text: payload.text.trim(),
      result: payload.result.trim(),
    });
    inc.resourcesNeeded = payload.resourcesNeeded.trim() || inc.resourcesNeeded || null;
    const before = inc.status;
    inc.status = inc.status === "not_confirmed" ? "qualification" : "in_progress";
    touch(
      inc,
      "Intervention",
      `${STATUS_LABEL[before]} → En cours : ${payload.text.trim()} (${payload.result.trim()}).`,
    );
    return mockClone(inc);
  },

  async resolve(id: string, payload: IncidentResolutionPayload): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    if (!ALLOWED[inc.status].includes("resolved")) {
      throw new ApiError(409, "E_TRANSITION", "L’incident n’est pas prêt à être résolu.");
    }
    if (
      !payload.solutionApplied.trim() ||
      !payload.testResults.trim() ||
      !payload.rootCause.trim() ||
      !payload.resolvedAt
    ) {
      throw new ApiError(
        422,
        "E_RESOLUTION_REQUIRED",
        "Complétez la solution, les tests, la cause et la date de résolution.",
      );
    }
    const resolvedAt = new Date(payload.resolvedAt);
    if (!Number.isFinite(resolvedAt.getTime())) {
      throw new ApiError(422, "E_VALIDATION", "La date de résolution est invalide.");
    }
    const before = inc.status;
    inc.solutionApplied = payload.solutionApplied.trim();
    inc.resolvedAt = resolvedAt.toISOString();
    inc.testResults = payload.testResults.trim();
    inc.rootCause = payload.rootCause.trim();
    inc.preventiveMeasure = payload.preventiveMeasure.trim() || null;
    inc.resolutionReport = [
      `Solution : ${inc.solutionApplied}`,
      `Tests : ${inc.testResults}`,
      `Cause : ${inc.rootCause}`,
      inc.preventiveMeasure ? `Prévention : ${inc.preventiveMeasure}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    inc.status = "resolved";
    touch(inc, "Résolution", `${STATUS_LABEL[before]} → Résolu.`);
    return mockClone(inc);
  },

  async close(id: string, payload: IncidentClosurePayload): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    if (inc.status !== "resolved" || !inc.resolutionReport) {
      throw new ApiError(409, "E_TRANSITION", "Seul un incident résolu avec compte rendu peut être clôturé.");
    }
    if (payload.reason.trim().length < 5 || payload.clientSummary.trim().length < 10) {
      throw new ApiError(422, "E_CLOSURE_REQUIRED", "Le motif et le résumé communicable au client sont obligatoires.");
    }
    const before = inc.status;
    inc.closureReason = payload.reason.trim();
    inc.clientSummary = payload.clientSummary.trim();
    inc.status = "closed";
    inc.closedAt = mockNow();
    touch(inc, "Clôture", `${STATUS_LABEL[before]} → Clôturé. ${inc.closureReason}`);
    return mockClone(inc);
  },

  /** Réouverture tracée d'un incident résolu, clôturé ou déclaré sans suite. */
  async reopen(id: string, reason: string): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    if (inc.status !== "closed" && inc.status !== "resolved" && inc.status !== "not_confirmed") {
      throw new ApiError(409, "E_TRANSITION", "Seul un incident résolu, clôturé ou sans suite se rouvre.");
    }
    if (reason.trim().length < 5) throw new ApiError(422, "E_VALIDATION", "Motif de réouverture obligatoire.");
    inc.status = "in_progress";
    inc.closedAt = null;
    touch(inc, "Réouverture", reason.trim());
    return mockClone(inc);
  },

  async escalate(id: string, reason: string): Promise<Incident> {
    await mockDelay();
    const inc = await find(id);
    assertEditable(inc);
    inc.escalationLevel += 1;
    inc.queue = inc.escalationLevel >= 2 ? "Direction des opérations" : "Sécurité / SOC";
    touch(inc, "Escalade", `Niveau ${inc.escalationLevel} (${inc.queue}) : ${reason}`);
    return mockClone(inc);
  },

  async addComment(id: string, text: string, visibility: "internal" | "client" = "internal"): Promise<Incident> {
    await mockDelay(200);
    const inc = await find(id);
    assertEditable(inc);
    if (!text.trim()) throw new ApiError(422, "E_VALIDATION", "Commentaire vide.");
    inc.comments.push({ id: mockId(), at: mockNow(), author: ACTOR, text: text.trim(), visibility });
    inc.updatedAt = mockNow();
    return mockClone(inc);
  },

  async addAction(id: string, text: string): Promise<Incident> {
    await mockDelay(200);
    const inc = await find(id);
    assertEditable(inc);
    if (!text.trim()) throw new ApiError(422, "E_VALIDATION", "Action vide.");
    inc.actions.push({ id: mockId(), at: mockNow(), author: ACTOR, text: text.trim() });
    touch(inc, "Action", text.trim());
    if (inc.status === "assigned") inc.status = "in_progress";
    return mockClone(inc);
  },

  async addAttachment(id: string, file: Incident["attachments"][number]): Promise<Incident> {
    await mockDelay(200);
    const inc = await find(id);
    assertEditable(inc);
    inc.attachments.push(file);
    touch(inc, "Pièce jointe", file.name);
    return mockClone(inc);
  },
};
