import {
  Activity,
  Award,
  BookOpen,
  CheckSquare,
  ClipboardList,
  HardDrive,
  LifeBuoy,
  Mail,
} from 'lucide-react';
import { SimulationApplication } from '@/src/modules/desktop/types';
import { UserRole } from '@/src/types';
import { SimulationRunnerApp } from '../core/SimulationRunnerApp';
import { ItDeviceManagerApp } from './apps/ItDeviceManagerApp';
import { ItHelpDeskApp } from './apps/ItHelpDeskApp';
import { ItKnowledgeBaseApp } from './apps/ItKnowledgeBaseApp';
import { ItMailApp } from './apps/ItMailApp';
import { ItNetworkMonitorApp } from './apps/ItNetworkMonitorApp';
import { ItPerformanceApp } from './apps/ItPerformanceApp';
import { ItTasksApp } from './apps/ItTasksApp';

/**
 * Dynamic DesktopShell application registry for the IT WORKSIM track.
 * Registers all 7 required IT support tools plus the Scenario Event Console.
 */
export const IT_WORKSIM_APPLICATIONS: readonly SimulationApplication[] = [
  {
    id: 'app-it-helpdesk',
    name: 'Help Desk',
    description: 'Support ticket queue, diagnostics, escalations, and 15:00 Shift Report',
    icon: LifeBuoy,
    component: ItHelpDeskApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 820, height: 560 },
    allowMultipleInstances: false,
    openOnLaunch: true,
  },
  {
    id: 'app-it-mail',
    name: 'Mail',
    description: 'Internal employee and manager email communications',
    icon: Mail,
    component: ItMailApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 740, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-it-devicemanager',
    name: 'Device Manager',
    description: 'Hardware inventory, OS details, maintenance logs, and probes',
    icon: HardDrive,
    component: ItDeviceManagerApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 760, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-it-networkmonitor',
    name: 'Network Monitor',
    description: 'Department connectivity, switches, service health, and incident alerts',
    icon: Activity,
    component: ItNetworkMonitorApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 780, height: 540 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-it-knowledgebase',
    name: 'Knowledge Base',
    description: 'Troubleshooting guides, escalation SOPs, and software approval policy',
    icon: BookOpen,
    component: ItKnowledgeBaseApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 740, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-it-tasks',
    name: 'Tasks',
    description: 'Shift priorities, deadlines, completion state, and shift clock',
    icon: CheckSquare,
    component: ItTasksApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 680, height: 500 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-it-performance',
    name: 'Performance',
    description: 'Shift completion, evidence log, and assessment release status',
    icon: Award,
    component: ItPerformanceApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 700, height: 520 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
  {
    id: 'app-workplace-brief',
    name: 'Scenario Brief',
    description: 'Shared scenario decision triggers and shift event timeline',
    icon: ClipboardList,
    component: SimulationRunnerApp,
    permissions: [UserRole.Student, UserRole.Admin],
    initialWindowSize: { width: 660, height: 500 },
    allowMultipleInstances: false,
    openOnLaunch: false,
  },
];
