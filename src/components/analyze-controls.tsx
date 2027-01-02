import { Popover } from "@base-ui/react/popover";
import { ArrowUpDownIcon, ChevronLeftIcon, ChevronRightIcon, MenuIcon, PlayIcon, SquareIcon } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";

import type { AnalysisController, AnalysisView } from "@/analyze/controller";
import { MoveInput } from "@/components/play-controls";
import { Button, buttonVariants } from "@/components/ui/button";
import { analyzeContent } from "@/content/analyze";

const copy = analyzeContent.controls;
const barButton = "h-11 touch-manipulation gap-1.5 md:h-9";

type MenuProps = Pick<ControlsProps, "view" | "controller" | "onFlip">;

function AnalyzeMenu({ view, controller, onFlip }: MenuProps) {
  const [open, setOpen] = useState(false);

  function flip() {
    onFlip();
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={buttonVariants({ variant: "ghost", className: barButton })}>
        <MenuIcon aria-hidden />
        {copy.menu}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={8} className="z-50">
          <Popover.Popup className="w-80 max-w-[calc(100vw-1rem)] space-y-4 rounded-lg border bg-popover p-4 text-popover-foreground shadow-md outline-none">
            <Popover.Title className="sr-only">{copy.menu}</Popover.Title>
            <Button variant="outline" className="h-11 w-full touch-manipulation md:h-9" onClick={flip}>
              <ArrowUpDownIcon aria-hidden />
              {copy.flip}
            </Button>
            <div className="max-md:[&_input]:h-11 max-md:[&_input]:text-base max-md:[&_button]:h-11">
              <MoveInput position={view.position} enabled onMove={(move) => controller.play([move])} />
            </div>
            <p className="border-t pt-3 text-sm text-muted-foreground md:hidden">{analyzeContent.intro}</p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SearchButton({ view, controller }: Pick<ControlsProps, "view" | "controller">) {
  const running = view.status === "settling" || view.status === "searching";
  const className = `${barButton} w-32 transition-colors ${running || view.canGoDeeper ? "" : "invisible"}`;
  const [label, icon, act]: readonly [string, ReactNode, () => void] = running
    ? [copy.stop, <SquareIcon key="stop" aria-hidden />, controller.stop]
    : [copy.goDeeper, <PlayIcon key="deeper" aria-hidden />, controller.goDeeper];
  return (
    <Button variant="outline" className={className} onClick={act}>
      {icon}
      {label}
    </Button>
  );
}

type ControlsProps = {
  readonly view: AnalysisView;
  readonly controller: AnalysisController;
  readonly canGoForward: boolean;
  readonly onFlip: () => void;
  readonly ref: Ref<HTMLDivElement>;
};

export function AnalyzeControls({ view, controller, canGoForward, onFlip, ref }: ControlsProps) {
  return (
    <div
      ref={ref}
      role="group"
      aria-label={copy.label}
      className="inset-x-0 bottom-0 z-20 flex h-12 items-center justify-between border-t bg-background px-1 max-md:fixed md:h-auto md:justify-start md:gap-2 md:border-t-0 md:px-0"
    >
      <AnalyzeMenu view={view} controller={controller} onFlip={onFlip} />
      <SearchButton view={view} controller={controller} />
      <div className="flex md:gap-2">
        <Button
          variant="ghost"
          className={`${barButton} w-14 md:w-11`}
          aria-label={copy.back}
          title={copy.back}
          disabled={view.path.length === 0}
          onClick={controller.back}
        >
          <ChevronLeftIcon aria-hidden className="size-6" />
        </Button>
        <Button
          variant="ghost"
          className={`${barButton} w-14 md:w-11`}
          aria-label={copy.forward}
          title={copy.forward}
          disabled={!canGoForward}
          onClick={controller.forward}
        >
          <ChevronRightIcon aria-hidden className="size-6" />
        </Button>
      </div>
    </div>
  );
}
