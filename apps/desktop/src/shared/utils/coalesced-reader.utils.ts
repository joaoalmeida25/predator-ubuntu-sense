export type ReadOutcome<TData> =
  | { isSuccess: true; data: TData }
  | { isSuccess: false; error: unknown };

export interface CoalescedReader {
  // Joins the read in flight, or starts one.
  read: () => Promise<void>;
  // Guarantees a read that starts after this call. Older reads are not published.
  readFresh: () => Promise<void>;
}

// At most one read runs at a time, plus at most one queued behind it. Every
// returned promise resolves after a current outcome has been published.
export const createCoalescedReader = <TData>(
  load: () => Promise<TData>,
  publish: (outcome: ReadOutcome<TData>) => void,
): CoalescedReader => {
  let generation = 0;
  let current: { settled: Promise<unknown>; done: Promise<void> } | null = null;
  let queued: Promise<void> | null = null;

  const loadOutcome = async (): Promise<ReadOutcome<TData>> => {
    try {
      return { isSuccess: true, data: await load() };
    } catch (error: unknown) {
      return { isSuccess: false, error };
    }
  };

  const start = (): Promise<void> => {
    const startGeneration = generation;
    const settled = loadOutcome();
    const done = settled.then((outcome): Promise<void> | undefined => {
      current = null;

      if (startGeneration !== generation) {
        return queued ?? undefined;
      }

      publish(outcome);

      return undefined;
    });

    current = { settled, done };

    return done;
  };

  return {
    read: () => queued ?? current?.done ?? start(),
    readFresh: () => {
      if (!current) {
        return queued ?? start();
      }

      generation += 1;
      queued ??= current.settled.then(() => {
        queued = null;

        return start();
      });

      return queued;
    },
  };
};
