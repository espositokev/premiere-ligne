"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";

import { weakestRadarIndex, type RadarPoint } from "@/lib/domain/evaluation";
import { useReducedMotion } from "@/lib/hooks/motion";

type TickProps = {
  x?: number | string;
  y?: number | string;
  textAnchor?: "start" | "middle" | "end" | "inherit";
  payload?: { value?: string };
  weakest?: string | null;
};

type DotProps = { cx?: number; cy?: number; index?: number };

/** Libellé d'axe sur deux lignes au besoin : rien n'est coupé sur un écran de téléphone. */
function AxisTick({ x, y, textAnchor, payload, weakest }: TickProps) {
  const label = payload?.value ?? "";
  const words = label.split(" ");
  const lines =
    label.length > 12 && words.length > 1
      ? [
          words.slice(0, Math.ceil(words.length / 2)).join(" "),
          words.slice(Math.ceil(words.length / 2)).join(" "),
        ]
      : [label];
  return (
    <text
      x={x}
      y={y}
      textAnchor={textAnchor}
      fill={label === weakest ? "var(--color-ink)" : "var(--color-muted)"}
      fontWeight={label === weakest ? 600 : 500}
      className="text-[11px] sm:text-xs"
      dominantBaseline="central"
    >
      {lines.map((line, i) => (
        <tspan key={line} x={x} dy={i === 0 ? (lines.length > 1 ? "-0.55em" : 0) : "1.1em"}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/**
 * Radar des compétences : un axe par compétence (moyenne de ses sous-compétences, 0 à 4).
 * Dernière évaluation en plein, précédente en clair, auto-évaluation en pointillés (§4.6).
 */
export function SkillRadar({
  points,
  selfLabel = "Auto-évaluation",
}: {
  points: RadarPoint[];
  selfLabel?: string;
}) {
  const data = points.map((p) => ({
    axis: p.label,
    current: p.current ?? 0,
    previous: p.previous ?? 0,
    self: p.self ?? 0,
  }));
  const hasPrevious = points.some((p) => p.previous !== null);
  const weakest = weakestRadarIndex(points);
  const weakestLabel = weakest === null ? null : (points[weakest]?.label ?? null);
  // La balle fluo du logo marque la compétence la plus faible ; les autres points restent discrets.
  const renderDot = ({ cx, cy, index }: DotProps) =>
    index === weakest ? (
      <circle
        key={`dot-${index}`}
        cx={cx}
        cy={cy}
        r={7}
        fill="var(--color-fluo)"
        stroke="var(--color-brand)"
        strokeWidth={2}
      />
    ) : (
      <circle key={`dot-${index}`} cx={cx} cy={cy} r={3} fill="var(--color-brand)" />
    );
  const hasSelf = points.some((p) => p.self !== null);
  // La forme part du centre et s'étire vers les notes ; elle se transforme si les notes changent.
  const reduced = useReducedMotion();

  return (
    <figure>
      <div className="h-80 w-full sm:h-[26rem]" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart
            data={data}
            outerRadius="64%"
            margin={{ top: 12, right: 56, bottom: 12, left: 56 }}
          >
            <PolarGrid stroke="var(--color-line)" />
            <PolarAngleAxis dataKey="axis" tick={<AxisTick weakest={weakestLabel} />} />
            <PolarRadiusAxis domain={[0, 4]} tickCount={5} tick={false} axisLine={false} />
            {hasPrevious ? (
              <Radar
                dataKey="previous"
                stroke="var(--color-link)"
                strokeOpacity={0.35}
                fill="var(--color-link)"
                fillOpacity={0.08}
                isAnimationActive={false}
              />
            ) : null}
            <Radar
              dataKey="current"
              animationBegin={120}
              animationDuration={650}
              animationEasing="ease-out"
              stroke="var(--color-brand)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              fill="var(--color-fluo)"
              fillOpacity={0.45}
              dot={renderDot}
              isAnimationActive={!reduced}
            />
            {hasSelf ? (
              <Radar
                dataKey="self"
                stroke="var(--color-ink)"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                fill="none"
                isAnimationActive={false}
              />
            ) : null}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border-2 border-brand bg-fluo/60" /> Dernière
          évaluation
        </span>
        {hasPrevious ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-sm border-2 border-link/40" /> Précédente
          </span>
        ) : null}
        {hasSelf ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t-2 border-dashed border-ink" /> {selfLabel}
          </span>
        ) : null}
        {weakestLabel ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-full border-2 border-brand bg-fluo" /> Point le plus
            faible : {weakestLabel}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
