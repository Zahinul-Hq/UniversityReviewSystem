import { useEffect } from "react";

type WindowWithMoments = Window & {
  __momentsManual?: boolean;
};

type MotionModule = {
  refresh?: () => void;
};

type MomentsModule = {
  mountAll?: (root?: Document | Element) => Promise<unknown>;
};

export async function initTasteKit(): Promise<void> {
  if (
    typeof window === "undefined" ||
    /jsdom/i.test(window.navigator.userAgent)
  ) {
    return;
  }

  (window as WindowWithMoments).__momentsManual = true;
  document.documentElement.dataset.tone = "light";

  const motionPath = "/assets/motion/motion.js";
  const momentsPath = "/assets/moments/moments.js";

  try {
    const [motionMod, momentsMod] = await Promise.all([
      import(/* @vite-ignore */ motionPath) as Promise<MotionModule>,
      import(/* @vite-ignore */ momentsPath) as Promise<MomentsModule>,
    ]);
    motionMod.refresh?.();
    if (document.querySelector("[data-moment]")) {
      await momentsMod.mountAll?.(document);
    }
  } catch {
    document.documentElement.classList.add("m-enter-done", "mo-safe");
  } finally {
    document.documentElement.dataset.ready = "1";
  }
}

export function usePageSetup(title: string): void {
  useEffect(() => {
    document.title = title;
    void initTasteKit();
  }, [title]);
}
