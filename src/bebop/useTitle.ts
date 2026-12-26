import { useEffect } from "react";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Bebop edition`;
  }, [title]);
}
