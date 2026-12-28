import type { ExternalToast } from "sonner";

type Toast = typeof import("sonner").toast;

let ready: Promise<Toast> | null = null;

/** The toaster is fetched and mounted the first time something has to be said. */
const mount = () =>
  (ready ??= Promise.all([import("react"), import("react-dom"), import("react-dom/client"), import("@/components/ui/sonner")]).then(
    ([{ createElement }, { flushSync }, { createRoot }, { Toaster, toast }]) => {
      const root = createRoot(document.body.appendChild(document.createElement("div")));
      // Synchronously, so the toaster is already listening when the first toast is sent.
      flushSync(() => root.render(createElement(Toaster)));
      return toast;
    },
  ));

export const notify = (kind: "success" | "error" | "message", text: string, options?: ExternalToast) =>
  void mount().then(
    (toast) => toast[kind](text, options),
    () => (ready = null),
  );

export const dismiss = (id: string) => void ready?.then((toast) => toast.dismiss(id), () => {});
