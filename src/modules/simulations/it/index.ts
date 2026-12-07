export { IT_WORKSIM_SCENARIO } from './itScenario';
export { IT_WORKSIM_APPLICATIONS } from './itApplications';
export {
  NEXA_IT_EMPLOYEES,
  INITIAL_IT_TICKETS,
  INITIAL_IT_DEVICES,
  IT_NETWORK_NODES,
  IT_DEPARTMENT_CONNECTIVITY,
  IT_MONITORED_SERVICES,
  IT_KNOWLEDGE_BASE_ARTICLES,
  INITIAL_IT_MAIL_MESSAGES,
} from './itSeedData';
export {
  createInitialItWorkspaceState,
  getUnlockedItTickets,
  getVisibleItMessages,
  summarizeTicketCounts,
  evaluateHrIncidentGrouping,
  evaluateDesktopFailureHandling,
  evaluateItMailMessage,
  validateItFinalShiftReport,
  computeItAssessment,
} from './itRules';
export type {
  ItCommunicationEvaluation,
  ItAssessmentBreakdown,
} from './itRules';
export { useItWorkspaceStore } from './itWorkspaceStore';
export type {
  ItTicketStatus,
  ItTicketPriority,
  ItDeviceStatus,
  NetworkHealthStatus,
  ItTicket,
  ItDeviceRecord,
  NetworkNodeRecord,
  KnowledgeBaseArticle,
  ItMailMessage,
  ItFinalShiftReport,
  ItWorkspaceState,
} from './types';
