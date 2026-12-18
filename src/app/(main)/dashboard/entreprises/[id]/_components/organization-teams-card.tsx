"use client";

import { type ReactNode, useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Plus, UsersRound } from "lucide-react";

import { GroupColorDot } from "@/app/(main)/dashboard/_components/groups/group-color-field";
import { DRIVER_GROUP_FAMILY } from "@/app/(main)/dashboard/_components/groups/group-family";
import { GroupFormDialog } from "@/app/(main)/dashboard/_components/groups/group-form-dialog";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDriverGroups } from "@/hooks/api/use-groups";

export function OrganizationTeamsCard({
  organizationId,
  organizationName,
}: {
  organizationId: string;
  organizationName: string;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const groups = useDriverGroups({ organizationId, page: 1, perPage: 100 });
  const rows = groups.data?.data ?? [];
  let content: ReactNode;

  if (groups.isPending) {
    content = <LoadingRows rows={3} />;
  } else if (groups.isError) {
    content = (
      <div className="px-4">
        <ErrorState error={groups.error} onRetry={() => groups.refetch()} />
      </div>
    );
  } else if (rows.length === 0) {
    content = (
      <div className="px-4">
        <EmptyState
          icon={<UsersRound />}
          title="Aucune équipe"
          description="Ce client ne possède pas encore d'équipe de conducteurs."
        />
      </div>
    );
  } else {
    content = (
      <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
        <TableHeader>
          <TableRow>
            <TableHead>Équipe</TableHead>
            <TableHead className="hidden md:table-cell">Description</TableHead>
            <TableHead className="text-right">Conducteurs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((group) => (
            <TableRow key={group.id}>
              <TableCell>
                <Link
                  href={`/dashboard/group_driver/${group.id}`}
                  prefetch={false}
                  className="flex items-center gap-2 font-medium hover:underline"
                >
                  <GroupColorDot color={group.color} />
                  {group.name}
                </Link>
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{group.description ?? "—"}</TableCell>
              <TableCell className="text-right tabular-nums">{group.membersCount}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Équipes</CardTitle>
        <CardDescription>
          {groups.data
            ? `${rows.length} équipe(s) de conducteurs pour ${organizationName}.`
            : "Équipes de conducteurs du client."}
        </CardDescription>
        <CardAction>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            Ajouter une équipe
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">{content}</CardContent>

      <GroupFormDialog
        family={DRIVER_GROUP_FAMILY}
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultOrganizationId={organizationId}
        onCreated={(group) => router.push(`/dashboard/group_driver/${group.id}`)}
      />
    </Card>
  );
}
