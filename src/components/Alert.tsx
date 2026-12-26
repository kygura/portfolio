import { AlertCircle, AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertType = "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "CAUTION";

interface AlertProps {
  type: AlertType;
  title?: string;
  children: React.ReactNode;
}

const icons = {
  NOTE: Info,
  TIP: CheckCircle,
  IMPORTANT: AlertCircle,
  WARNING: AlertTriangle,
  CAUTION: XCircle,
};

const titles = {
  NOTE: "Note",
  TIP: "Tip",
  IMPORTANT: "Important",
  WARNING: "Warning",
  CAUTION: "Caution",
};

// Framed for notes; the two that warn are a solid black block.
const Alert = ({ type, title, children }: AlertProps) => {
  const Icon = icons[type];

  return (
    <div className={cn("callout", (type === "WARNING" || type === "CAUTION") && "callout--warn")}>
      <div className="callout__title">
        <Icon strokeWidth={2.75} aria-hidden="true" />
        <span>{title || titles[type]}</span>
      </div>
      <div className="callout__body">{children}</div>
    </div>
  );
};

export default Alert;
