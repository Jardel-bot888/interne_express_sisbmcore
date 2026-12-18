"use client";

import { type FormEvent, useMemo, useState } from "react";

import { Award, Medal, Settings2, ShieldAlert, TrendingUp } from "lucide-react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { INITIAL_MONTHLY_METRICS, type ScoreRules } from "./driver-demo-data";
import { useDriverDemoStore } from "./driver-demo-store";

const chartConfig = {
  score: { label: "Score de conduite", color: "var(--chart-1)" },
} satisfies ChartConfig;

function calculateScore(
  counts: { speeding: number; hardBraking: number; harshAcceleration: number },
  rules: ScoreRules,
) {
  return Math.max(
    0,
    Math.min(
      100,
      100 -
        counts.speeding * rules.speedingPenalty -
        counts.hardBraking * rules.brakingPenalty -
        counts.harshAcceleration * rules.accelerationPenalty,
    ),
  );
}

function scoreTone(score: number): "success" | "warning" | "danger" {
  if (score >= 85) return "success";
  if (score >= 70) return "warning";
  return "danger";
}

function distribute(total: number, weights: number[]) {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (weightSum === 0) return weights.map(() => 0);

  const values = weights.map((weight) => Math.floor((total * weight) / weightSum));
  let remainder = total - values.reduce((sum, value) => sum + value, 0);
  for (let index = 0; remainder > 0; index = (index + 1) % values.length) {
    values[index] += 1;
    remainder -= 1;
  }
  return values;
}

export function DriverDemoPerformance() {
  const { drivers, scoreRules, setScoreRules } = useDriverDemoStore();
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? "");
  const [rulesOpen, setRulesOpen] = useState(false);
  const driver = drivers.find((item) => item.id === driverId);

  const ranking = useMemo(
    () =>
      drivers
        .map((item) => ({ driver: item, score: calculateScore(item.summary, scoreRules) }))
        .sort((a, b) => b.score - a.score),
    [drivers, scoreRules],
  );
  const currentScore = driver ? calculateScore(driver.summary, scoreRules) : 0;
  const currentRank = ranking.findIndex((item) => item.driver.id === driverId) + 1;
  const monthlyScores =
    driver &&
    INITIAL_MONTHLY_METRICS.map((_metric, index) => {
      const monthCounts = {
        trips: distribute(
          driver.summary.trips,
          INITIAL_MONTHLY_METRICS.map((item) => item.trips),
        )[index],
        kilometers: distribute(
          driver.summary.kilometers,
          INITIAL_MONTHLY_METRICS.map((item) => item.kilometers),
        )[index],
        drivingHours: distribute(
          driver.summary.drivingHours,
          INITIAL_MONTHLY_METRICS.map((item) => item.drivingHours),
        )[index],
        speeding: distribute(
          driver.summary.speeding,
          INITIAL_MONTHLY_METRICS.map((item) => item.speeding),
        )[index],
        hardBraking: distribute(
          driver.summary.hardBraking,
          INITIAL_MONTHLY_METRICS.map((item) => item.hardBraking),
        )[index],
        harshAcceleration: distribute(
          driver.summary.harshAcceleration,
          INITIAL_MONTHLY_METRICS.map((item) => item.harshAcceleration),
        )[index],
      };
      return {
        ...INITIAL_MONTHLY_METRICS[index],
        ...monthCounts,
        score: calculateScore(monthCounts, scoreRules),
      };
    });
  const violations = driver
    ? driver.summary.speeding + driver.summary.hardBraking + driver.summary.harshAcceleration
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-semibold text-lg">Performance de conduite</h2>
          <p className="text-muted-foreground text-sm">Score, infractions et évolution mensuelle simulés.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select value={driverId} onValueChange={setDriverId}>
            <SelectTrigger className="w-full sm:w-64" aria-label="Choisir le conducteur">
              <SelectValue placeholder="Sélectionner un conducteur" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {drivers.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.firstName} {item.lastName}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setRulesOpen(true)}>
            <Settings2 data-icon="inline-start" />
            Configurer le score
          </Button>
        </div>
      </div>

      {driver ? (
        <>
          <div className={metricGridClass}>
            <MetricCard
              icon={Award}
              label="Score de conduite"
              value={`${currentScore}/100`}
              hint={currentScore >= 85 ? "Conduite maîtrisée." : "Des axes d'amélioration sont identifiés."}
            />
            <MetricCard
              icon={ShieldAlert}
              label="Infractions"
              value={violations}
              hint="Événements de conduite comptabilisés."
            />
            <MetricCard
              icon={TrendingUp}
              label="Incidents"
              value={driver.summary.incidents}
              hint="Incidents rattachés au conducteur."
            />
            <MetricCard
              icon={Medal}
              label="Classement"
              value={`#${currentRank} / ${drivers.length}`}
              hint="Classement de la maquette."
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
            <Card>
              <CardHeader>
                <CardTitle>Évolution mensuelle</CardTitle>
                <CardDescription>Score recalculé avec la formule actuellement configurée.</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={chartConfig} className="aspect-auto h-72 w-full">
                  <LineChart data={monthlyScores ?? []} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                    <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={34} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      dataKey="score"
                      type="monotone"
                      stroke="var(--color-score)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Classement des conducteurs</CardTitle>
                <CardDescription>Calculé à partir des événements fictifs et de la formule active.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {ranking.map(({ driver: rankedDriver, score }, index) => (
                  <div key={rankedDriver.id} className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-sm">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-sm">
                        {rankedDriver.firstName} {rankedDriver.lastName}
                      </p>
                      <Progress value={score} aria-label={`Score de ${rankedDriver.firstName}: ${score} sur 100`} />
                    </div>
                    <StatusBadge tone={scoreTone(score)} dot={false}>
                      {score}
                    </StatusBadge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Formule de calcul</CardTitle>
              <CardDescription>
                Score = max(0, 100 − (excès de vitesse × {scoreRules.speedingPenalty} + freinage brusque ×{" "}
                {scoreRules.brakingPenalty} + accélération brusque × {scoreRules.accelerationPenalty})).
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <RuleSummary label="Pénalité — excès de vitesse" value={scoreRules.speedingPenalty} />
              <RuleSummary label="Pénalité — freinage brusque" value={scoreRules.brakingPenalty} />
              <RuleSummary label="Pénalité — accélération brusque" value={scoreRules.accelerationPenalty} />
            </CardContent>
          </Card>
        </>
      ) : null}

      <ScoreRulesDialog
        open={rulesOpen}
        rules={scoreRules}
        onOpenChange={setRulesOpen}
        onSave={(rules) => {
          setScoreRules(rules);
          setRulesOpen(false);
        }}
      />
    </div>
  );
}

function RuleSummary({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-1 font-semibold tabular-nums">{value} points</p>
    </div>
  );
}

function ScoreRulesDialog({
  open,
  rules,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  rules: ScoreRules;
  onOpenChange: (open: boolean) => void;
  onSave: (rules: ScoreRules) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onSave({
      speedingPenalty: Number(formData.get("speedingPenalty")),
      brakingPenalty: Number(formData.get("brakingPenalty")),
      accelerationPenalty: Number(formData.get("accelerationPenalty")),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Configurer la formule du score</DialogTitle>
          <DialogDescription>
            Les pénalités sont exprimées en points retirés par événement. Valeurs temporaires de la maquette.
          </DialogDescription>
        </DialogHeader>
        <form id="driver-score-rules-form" onSubmit={submit}>
          <FieldGroup>
            <FieldSet>
              <FieldLegend>Pénalités par événement</FieldLegend>
              <Field>
                <FieldLabel htmlFor="demo-score-speeding">Excès de vitesse</FieldLabel>
                <Input
                  id="demo-score-speeding"
                  name="speedingPenalty"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={rules.speedingPenalty}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="demo-score-braking">Freinage brusque</FieldLabel>
                <Input
                  id="demo-score-braking"
                  name="brakingPenalty"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={rules.brakingPenalty}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="demo-score-acceleration">Accélération brusque</FieldLabel>
                <Input
                  id="demo-score-acceleration"
                  name="accelerationPenalty"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={rules.accelerationPenalty}
                  required
                />
              </Field>
            </FieldSet>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="submit" form="driver-score-rules-form">
            Appliquer à la maquette
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
