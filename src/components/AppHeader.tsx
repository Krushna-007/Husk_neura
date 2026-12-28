/** Top bar: whose app this is, the project file, help and panels. */
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { useCourseStore } from "../lib/course-store";
import { useFlowStore } from "../lib/flow-store";
import { downloadFile, parseProject, serializeProject } from "../lib/project-file";
import { useGraphActions } from "../lib/use-graph-actions";
import { useUiStore } from "../lib/ui-store";
import { TutorialGuide } from "./TutorialGuide";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Icon } from "./ui/icon";

const TUTORIAL_KEY = "huskml_has_seen_tutorial";

export function AppHeader() {
  const { nodes, edges } = useFlowStore();
  const { isCourseMode, currentCourse, currentLesson, exitCourse } = useCourseStore();
  const { libraryOpen, outputOpen, toggleLibrary, toggleOutput } = useUiStore();
  const actions = useGraphActions();
  const fileRef = useRef<HTMLInputElement>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showClear, setShowClear] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const isEmpty = nodes.length === 0;
  const inCourse = isCourseMode && currentCourse !== null;

  useEffect(() => {
    if (localStorage.getItem(TUTORIAL_KEY)) return;
    localStorage.setItem(TUTORIAL_KEY, "true");
    setShowTutorial(true);
  }, []);

  const handleExport = () =>
    downloadFile(
      `huskml-project-${Date.now()}.json`,
      serializeProject({ nodes, edges }),
      "application/json"
    );

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      actions.replace(parseProject(await file.text()));
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "This file could not be read.");
    }
    // Lets the same file be chosen again.
    input.value = "";
  };

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-rule-soft bg-chrome pl-4 pr-2 max-sm:pl-3">
      <a
        href="https://huskml.maverickspectrum.com"
        target="_blank"
        rel="noopener noreferrer"
        title="Neura by HuskML"
        className="flex items-center gap-2.5 rounded-sm"
      >
        <img src="/favicon_new.svg" alt="" className="size-6" />
        <span className="text-[15px] font-medium leading-none max-sm:sr-only">Neura</span>
        <span className="hidden text-[13px] text-ink-muted xl:inline">by HuskML</span>
      </a>
      {inCourse && (
        <p className="ml-3 truncate text-[13px] text-ink-muted">
          {currentCourse.title}
          {currentLesson && `: ${currentLesson.title}`}
        </p>
      )}

      <div className="ml-auto flex items-center gap-0.5">
        <HeaderButton
          icon="trash-2"
          label="Clear"
          disabled={isEmpty}
          onClick={() => setShowClear(true)}
        />
        {inCourse ? (
          <Button variant="outline" size="sm" onClick={exitCourse}>
            Leave course
          </Button>
        ) : (
          <>
            <HeaderButton
              icon="circle-question-mark"
              label="Tutorial"
              onClick={() => setShowTutorial(true)}
            />
            <HeaderButton
              icon="arrow-up-from-line"
              label="Import"
              onClick={() => fileRef.current?.click()}
            />
            <HeaderButton
              icon="arrow-down-to-line"
              label="Export"
              disabled={isEmpty}
              onClick={handleExport}
            />
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              aria-label="Project file"
              onChange={handleImport}
              className="hidden"
            />
          </>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleLibrary}
          aria-pressed={libraryOpen}
          aria-label={libraryOpen ? "Hide library" : "Show library"}
          title={libraryOpen ? "Hide library" : "Show library"}
        >
          <Icon name="panel-left" className="-rotate-90" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleOutput}
          aria-pressed={outputOpen}
          aria-label={outputOpen ? "Hide code" : "Show code"}
          title={outputOpen ? "Hide code" : "Show code"}
        >
          <Icon name="panel-left" className="-scale-x-100" />
        </Button>
      </div>

      <TutorialGuide isOpen={showTutorial} onClose={() => setShowTutorial(false)} />

      <Dialog open={showClear} onOpenChange={setShowClear}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Clear the stage?</DialogTitle>
            <DialogDescription>
              This removes {nodes.length} {nodes.length === 1 ? "layer" : "layers"}. You can bring
              them back with Undo.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setShowClear(false)}>
              Keep layers
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                actions.clear();
                setShowClear(false);
              }}
            >
              Clear stage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importError !== null} onOpenChange={() => setImportError(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>That file did not open</DialogTitle>
            <DialogDescription>{importError} Your network is unchanged.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setImportError(null)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setImportError(null);
                fileRef.current?.click();
              }}
            >
              Choose another file
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}

/** Icon and word on a wide window, icon alone on a narrow one. */
function HeaderButton({
  icon,
  label,
  ...props
}: {
  icon: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      title={label}
      className="px-3 max-lg:size-9 max-lg:p-0"
      {...props}
    >
      <Icon name={icon} />
      <span className="max-lg:sr-only">{label}</span>
    </Button>
  );
}
