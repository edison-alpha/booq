import { Skeleton } from "@/components/loading/skeleton";

const W = ["w-3/5", "w-2/5", "w-4/5", "w-1/2", "w-3/4"];

/** Loading shape of the task list: grouped rows with a status dot, a title and the property columns. */
export function TaskListSkeleton({ groups = 3 }: { groups?: number }) {
  return (
    <div
      className="overflow-hidden rounded-3xl bg-s1 p-2"
      aria-busy="true"
      aria-label="Loading tasks"
    >
      {Array.from({ length: groups }, (_, g) => (
        <div
          key={g}
          className="pb-3"
        >
          <div className="flex h-10 items-center gap-2 px-3 pt-2">
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-4 w-5" />
          </div>
          {Array.from({ length: g === 0 ? 4 : 3 }, (_, r) => (
            <div
              key={r}
              className="flex min-h-[42px] items-center gap-3 border-b border-line px-5"
            >
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <Skeleton className={`h-4 ${W[(g + r) % W.length]}`} />
              <span className="flex-1" />
              <Skeleton className="hidden h-5 w-16 sm:block" />
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <Skeleton className="hidden h-5 w-20 md:block" />
              <Skeleton className="h-5 w-6" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Loading shape of the board: columns with a pill header and a few cards. */
export function TaskBoardSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <div
      className="flex gap-3.5 overflow-hidden"
      aria-busy="true"
      aria-label="Loading board"
    >
      {Array.from({ length: columns }, (_, c) => (
        <div
          key={c}
          className="flex min-h-64 w-[290px] shrink-0 flex-col gap-2.5 rounded-3xl bg-s1 p-3"
        >
          <div className="flex items-center gap-2 px-1.5">
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-4 w-4" />
          </div>
          {Array.from({ length: c % 2 ? 2 : 3 }, (_, i) => (
            <div
              key={i}
              className="flex flex-col gap-2 rounded-2xl bg-s2 p-3"
            >
              <Skeleton className="h-3 w-10 bg-s3" />
              <Skeleton className="h-4 w-11/12 bg-s3" />
              <Skeleton className={`h-4 bg-s3 ${i % 2 ? "w-1/2" : "w-3/4"}`} />
              <div className="flex items-center gap-2 pt-1">
                <Skeleton className="h-4 w-4 bg-s3" />
                <Skeleton className="h-4 w-14 bg-s3" />
                <span className="flex-1" />
                <Skeleton className="size-5 rounded-full bg-s3" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Loading shape of a project page before its name and tabs are known. */
export function ProjectSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading project"
    >
      <div className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-7 w-56" />
      </div>
      <div className="flex gap-5 border-b border-line pb-3">
        {["w-16", "w-12", "w-14", "w-12", "w-12"].map((w, i) => (
          <Skeleton
            key={i}
            className={`h-5 ${w}`}
          />
        ))}
      </div>
      <TaskListSkeleton groups={2} />
    </div>
  );
}

/** Loading shape of the files tab: a grid of thumbnails. */
export function FilesSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      aria-busy="true"
      aria-label="Loading files"
    >
      {Array.from({ length: 10 }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-2"
        >
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-3.5 w-3/4" />
        </div>
      ))}
    </div>
  );
}

/** Loading shape of the docs tab: a list of document rows. */
export function DocsSkeleton() {
  return (
    <div
      className="flex flex-col gap-2"
      aria-busy="true"
      aria-label="Loading docs"
    >
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-2xl bg-s1 p-4"
        >
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className={`h-4 ${W[i % W.length]}`} />
        </div>
      ))}
    </div>
  );
}
