import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  XCircle,
} from 'lucide-react';

export type SemanticTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusLabelProps {
  label: string;
  tone: SemanticTone;
  icon?: 'check' | 'clock' | 'alert' | 'lock' | 'x' | 'shield';
}

const TONE_CLASSES: Record<SemanticTone, string> = {
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
  info: 'text-sky-700',
  neutral: 'text-slate-600',
};

export function StatusLabel({ label, tone, icon }: StatusLabelProps) {
  const colorClass = TONE_CLASSES[tone];

  const renderIcon = () => {
    switch (icon) {
      case 'check':
        return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'clock':
        return <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'alert':
        return <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'lock':
        return <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'x':
        return <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'shield':
        return <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      default:
        return (
          <span
            className="w-1.5 h-1.5 rounded-xs bg-current shrink-0"
            aria-hidden="true"
          />
        );
    }
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${colorClass}`}>
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
}

export function getPOStatusTone(status: string): { tone: SemanticTone; icon?: StatusLabelProps['icon'] } {
  switch (status) {
    case 'Paid':
    case 'Fully Received':
    case 'Approved':
      return { tone: 'success', icon: 'check' };
    case 'Pending Approval':
      return { tone: 'warning', icon: 'clock' };
    case 'Partially Received':
    case 'Invoiced':
      return { tone: 'info', icon: 'clock' };
    case 'Rejected':
      return { tone: 'danger', icon: 'x' };
    default:
      return { tone: 'neutral' };
  }
}

export function getInvoiceStatusTone(status: string): { tone: SemanticTone; icon?: StatusLabelProps['icon'] } {
  switch (status) {
    case 'Paid':
      return { tone: 'success', icon: 'check' };
    case 'Matched':
      return { tone: 'info', icon: 'check' };
    case 'Blocked':
      return { tone: 'danger', icon: 'lock' };
    default:
      return { tone: 'neutral' };
  }
}
