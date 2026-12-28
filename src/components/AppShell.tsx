/** The frame: top bar, stage, library and output, split by thin lines. */
import { useCourseStore } from "../lib/course-store";
import { useUiStore } from "../lib/ui-store";
import { AppHeader } from "./AppHeader";
import { CanvasEditor } from "./CanvasEditor";
import { CoursePrompt } from "./CoursePrompt";
import { CourseSelector } from "./CourseSelector";
import { LessonViewer } from "./LessonViewer";
import { Library } from "./Library";
import { QuickAdd } from "./QuickAdd";
import { RightPanel } from "./RightPanel";

export function AppShell() {
  const { isCourseMode, showLessonViewer, currentCourse } = useCourseStore();
  const { libraryOpen, outputOpen } = useUiStore();

  const output = !isCourseMode ? (
    <RightPanel />
  ) : !currentCourse ? (
    <CourseSelector />
  ) : showLessonViewer ? (
    <LessonViewer />
  ) : (
    <CoursePrompt />
  );

  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <AppHeader />
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="min-h-0 flex-1">
            <CanvasEditor />
          </main>
          {libraryOpen && <Library />}
        </div>
        {outputOpen && (
          <aside
            aria-label="Code and inspector"
            className="z-20 w-[380px] max-w-full shrink-0 overflow-hidden border-l border-rule-soft bg-chrome max-lg:absolute max-lg:inset-y-0 max-lg:right-0"
          >
            {output}
          </aside>
        )}
      </div>
      <QuickAdd />
    </div>
  );
}
