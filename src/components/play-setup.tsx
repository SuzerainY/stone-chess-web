"use client";

import { Chess } from "chessops/chess";
import type { Color } from "chessops/types";
import { opposite } from "chessops/util";
import { ChevronRightIcon } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";

import { RichText } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { playContent, type ColorChoice } from "@/content/play";
import { parseStartPosition, type StartPosition, type StartProblem } from "@/game/start";
import type { EngineStatus } from "@/play/controller";
import type { PlaySettings } from "@/play/game";
import { defaultLevel, levelOrder, type LevelId, type OfferedLevelId } from "@/play/levels";
import { gamesIn, type PlayRecord, type Tally } from "@/play/record";
import { controlOrder, defaultControl, type ControlId } from "@/play/time-control";

const copy = playContent.setup;
const colorChoices: readonly ColorChoice[] = ["white", "random", "black"];
const optionClass =
  "flex cursor-pointer flex-col rounded-lg border px-3 py-2 text-sm has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

type ChoiceGroupProps<T extends string> = {
  readonly legend: string;
  readonly options: readonly T[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly label: (option: T) => ReactNode;
  readonly columns: string;
};

function ChoiceGroup<T extends string>({ legend, options, value, onChange, label, columns }: ChoiceGroupProps<T>) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className={`grid gap-2 ${columns}`}>
        {options.map((option) => (
          <label key={option} className={optionClass}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {label(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function tallyText(tally: Tally): string {
  return gamesIn(tally) === 0 ? copy.noGames : copy.tally(tally);
}

function LevelLabel({ level, record }: { level: LevelId; record: PlayRecord }) {
  const { label, note } = copy.levels[level];
  return (
    <>
      <span className="font-medium">
        {label}
        {note === undefined ? null : <span className="font-normal text-muted-foreground"> · {note}</span>}
      </span>
      <span className="text-xs text-muted-foreground">{tallyText(record[level])}</span>
    </>
  );
}

function randomColor(): Color {
  return Math.random() < 0.5 ? "white" : "black";
}

function startPosition(fen: string): StartPosition {
  return fen.trim() === "" ? { kind: "ok", position: Chess.default() } : parseStartPosition(fen);
}

type PlaySetupProps = {
  readonly engine: EngineStatus;
  readonly record: PlayRecord;
  readonly onStart: (settings: PlaySettings, start: Chess) => void;
};

function StrengthNote() {
  return (
    <details className="group/strength -mt-3 text-sm">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-x-2 rounded-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        {copy.strength.heading}
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open/strength:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <p className="passages mt-2 max-w-prose text-muted-foreground">
        <RichText content={copy.strength.body} />
      </p>
    </details>
  );
}

export function PlaySetup({ engine, record, onStart }: PlaySetupProps) {
  const [color, setColor] = useState<ColorChoice>("random");
  const [level, setLevel] = useState<OfferedLevelId>(defaultLevel);
  const [control, setControl] = useState<ControlId>(defaultControl);
  const [fen, setFen] = useState("");
  const [problem, setProblem] = useState<StartProblem>();
  const fenId = useId();
  const problemId = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const start = startPosition(fen);
    if (start.kind === "error") {
      setProblem(start.problem);
      return;
    }
    const player = color === "random" ? randomColor() : color;
    onStart({ stoneColor: opposite(player), level, control }, start.position);
  }

  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col gap-6">
      <ChoiceGroup
        legend={copy.colorLegend}
        options={colorChoices}
        value={color}
        onChange={setColor}
        label={(option) => copy.colorChoices[option]}
        columns="grid-cols-3"
      />
      <ChoiceGroup
        legend={copy.levelLegend}
        options={levelOrder}
        value={level}
        onChange={setLevel}
        label={(option) => <LevelLabel level={option} record={record} />}
        columns="sm:grid-cols-3"
      />
      <StrengthNote />
      <ChoiceGroup
        legend={copy.controlLegend}
        options={controlOrder}
        value={control}
        onChange={setControl}
        label={(option) => copy.controls[option]}
        columns="grid-cols-3 sm:grid-cols-5"
      />
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">{copy.fromPosition}</summary>
        <div className="mt-3 flex flex-col gap-1">
          <label htmlFor={fenId} className="text-xs text-muted-foreground">
            {copy.fenLabel}
          </label>
          <input
            id={fenId}
            value={fen}
            onChange={(event) => {
              setFen(event.target.value);
              setProblem(undefined);
            }}
            aria-invalid={problem !== undefined}
            aria-describedby={problem === undefined ? undefined : problemId}
            spellCheck={false}
            autoComplete="off"
            className="h-9 rounded-lg border bg-background px-3 font-mono text-xs"
          />
          {problem === undefined ? null : (
            <p id={problemId} className="text-sm text-destructive">
              {copy.fenProblems[problem]}
            </p>
          )}
        </div>
      </details>
      {engine === "failed" ? <p className="text-sm text-destructive">{playContent.engineFailed}</p> : null}
      <div>
        <Button type="submit" size="lg" className="px-6" disabled={engine === "loading"}>
          {engine === "loading" ? copy.preparing : copy.start}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        <RichText content={copy.rated} />
      </p>
    </form>
  );
}
