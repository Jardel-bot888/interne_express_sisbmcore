"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { incidentService } from "@/services/incident.service";
import type { Severity } from "@/types/alerting";
import type { Attachment } from "@/types/billing";
import type {
  CreateIncidentPayload,
  IncidentAssignmentPayload,
  IncidentClosurePayload,
  IncidentInterventionPayload,
  IncidentListParams,
  IncidentQualificationPayload,
  IncidentResolutionPayload,
  IncidentStatus,
} from "@/types/incident";

import { queryKeys } from "./query-keys";

export function useIncidents(params: IncidentListParams = {}) {
  return useQuery({
    queryKey: queryKeys.incidents.list(params),
    queryFn: () => incidentService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useIncident(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.incidents.detail(id ?? ""),
    queryFn: () => incidentService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useIncidentStats(organizationId?: string) {
  return useQuery({
    queryKey: [...queryKeys.incidents.stats, organizationId ?? null],
    queryFn: () => incidentService.stats(organizationId),
  });
}

function useIncidentMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.incidents.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.alerting.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.clientIncidents.all }),
      ]),
  });
}

export const useCreateIncident = () => useIncidentMutation((p: CreateIncidentPayload) => incidentService.create(p));
export const useQualifyIncident = () =>
  useIncidentMutation(({ id, payload }: { id: string; payload: IncidentQualificationPayload }) =>
    incidentService.qualify(id, payload),
  );
export const useAssignIncident = () =>
  useIncidentMutation(({ id, payload }: { id: string; payload: IncidentAssignmentPayload }) =>
    incidentService.assign(id, payload),
  );
export const useRecordIncidentIntervention = () =>
  useIncidentMutation(({ id, payload }: { id: string; payload: IncidentInterventionPayload }) =>
    incidentService.recordIntervention(id, payload),
  );
export const useResolveIncident = () =>
  useIncidentMutation(({ id, payload }: { id: string; payload: IncidentResolutionPayload }) =>
    incidentService.resolve(id, payload),
  );
export const useCloseIncident = () =>
  useIncidentMutation(({ id, payload }: { id: string; payload: IncidentClosurePayload }) =>
    incidentService.close(id, payload),
  );
export const useSetIncidentPriority = () =>
  useIncidentMutation(({ id, priority }: { id: string; priority: Severity }) =>
    incidentService.setPriority(id, priority),
  );
export const useSetIncidentStatus = () =>
  useIncidentMutation(({ id, status, note }: { id: string; status: IncidentStatus; note?: string }) =>
    incidentService.setStatus(id, status, note),
  );
export const useReopenIncident = () =>
  useIncidentMutation(({ id, reason }: { id: string; reason: string }) => incidentService.reopen(id, reason));
export const useEscalateIncident = () =>
  useIncidentMutation(({ id, reason }: { id: string; reason: string }) => incidentService.escalate(id, reason));
export const useAddIncidentComment = () =>
  useIncidentMutation(
    ({ id, text, visibility }: { id: string; text: string; visibility?: "internal" | "client" }) =>
      incidentService.addComment(id, text, visibility),
  );
export const useAddIncidentAction = () =>
  useIncidentMutation(({ id, text }: { id: string; text: string }) => incidentService.addAction(id, text));
export const useAddIncidentAttachment = () =>
  useIncidentMutation(({ id, file }: { id: string; file: Attachment & { visibility: "internal" | "client" } }) =>
    incidentService.addAttachment(id, file),
  );
