import {
  Award,
  CheckSquare,
  ClipboardList,
  DollarSign,
  FolderOpen,
  Mail,
  Table,
} from 'lucide-react';
import { SimulationApplication } from '@/src/modules/desktop/types';
import { UserRole } from '@/src/types';
import { SimulationRunnerApp } from '../core/SimulationRunnerApp';
import { BusinessFilesApp } from './apps/BusinessFilesApp';
import { BusinessFinanceApp } from './apps/BusinessFinanceApp';
import { BusinessMailApp } from './apps/BusinessMailApp';
import { BusinessPerformanceApp } from './apps/BusinessPerformanceApp';
import { BusinessSpreadsheetApp } from './apps/BusinessSpreadsheetApp';
import { BusinessTasksApp } from './apps/BusinessTasksApp';

/**
 * Dynamic DesktopShell application registry for the Business WORKSIM track.
 * Registers all 6 required Business applications plus the Scenario Brief console.
 */
export const BUSINESS_WORKSIM_APPLICATIONS: readonly SimulationApplication[] = [
  {
    id: 'app-bus-mail',
    name: 'Mail',
    description: 'Internal leadership and external client correspondence with attachments',
    icon: Mail,
    component: BusinessMailApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 760, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: true,
  },
  {
    id: 'app-bus-spreadsheet',
    name: 'Spreadsheet',
    description: 'Financial workbook with safe formula parser, formatting, and live charts',
    icon: Table,
    component: BusinessSpreadsheetApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 820, height: 560 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-bus-finance',
    name: 'Finance',
    description: 'KPIs, cash flow, anomaly review, investment A vs B, and final report',
    icon: DollarSign,
    component: BusinessFinanceApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 780, height: 540 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-bus-files',
    name: 'Files',
    description: 'Business reports, PO, invoice, confidential record, and proposals',
    icon: FolderOpen,
    component: BusinessFilesApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 760, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-bus-tasks',
    name: 'Tasks',
    description: 'Operations tasks, priorities, deadlines, and shift clock',
    icon: CheckSquare,
    component: BusinessTasksApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 680, height: 500 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-bus-performance',
    name: 'Performance',
    description: 'Shift completion, evidence generated, and assessment status',
    icon: Award,
    component: BusinessPerformanceApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 700, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-workplace-brief',
    name: 'Scenario Brief',
    description: 'Shared scenario events, decisions, and shift timeline',
    icon: ClipboardList,
    component: SimulationRunnerApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 660, height: 500 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
];
