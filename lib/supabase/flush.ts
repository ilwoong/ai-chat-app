type FlushControllerOptions = {
  write: () => Promise<void>;
  onError: (error: unknown) => void;
  onSuccess: () => void;
};

export function createFlushController({ write, onError, onSuccess }: FlushControllerOptions) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let rerun = false;

  async function run() {
    if (running) {
      rerun = true;
      return;
    }
    running = true;
    try {
      await write();
      onSuccess();
    } catch (error) {
      onError(error);
    } finally {
      running = false;
      if (rerun) {
        rerun = false;
        void run();
      }
    }
  }

  return {
    schedule() {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        void run();
      }, 400);
    },
    flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      void run();
    },
  };
}
