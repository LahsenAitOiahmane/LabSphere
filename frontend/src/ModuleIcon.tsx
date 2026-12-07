/* eslint-disable react-refresh/only-export-components -- the icon map is part of this component module. */
import {
  Activity,
  Bell,
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Microscope,
  Ruler,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export const moduleIcons: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  dashboard: ChartNoAxesCombined,
  equipment: Microscope,
  maintenance: Wrench,
  calibration: Ruler,
  stock: Boxes,
  document: FileText,
  notification: Bell,
  audit: ClipboardList,
  health: Activity,
};

export function ModuleIcon({
  name,
  size = 18,
  strokeWidth = 1.7,
}: {
  name: string;
  size?: number;
  strokeWidth?: number;
}) {
  const Icon = moduleIcons[name] ?? Microscope;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
