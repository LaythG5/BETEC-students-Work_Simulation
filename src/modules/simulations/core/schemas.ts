import { z } from 'zod';
import { SimulationStatusSchema, SimulationTrackSchema } from '@/src/modules/auth/schemas';
import { EngineTaskStatus, TaskPriority } from './types';

/**
 * Zod schema for EngineTaskStatus enum.
 */
export const EngineTaskStatusSchema = z.nativeEnum(EngineTaskStatus);

/**
 * Zod schema for TaskPriority enum.
 */
export const TaskPrioritySchema = z.nativeEnum(TaskPriority);

/**
 * Zod schema for declarative ScenarioTrigger variants.
 */
export const ScenarioTriggerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('on_start') }),
  z.object({
    type: z.literal('time'),
    atMinutesFromStart: z.number().min(0),
  }),
  z.object({
    type: z.literal('task_completed'),
    taskId: z.string().min(1),
  }),
  z.object({
    type: z.literal('action_selected'),
    eventId: z.string().min(1),
    actionId: z.string().min(1),
  }),
  z.object({
    type: z.literal('app_action'),
    appId: z.string().min(1),
    actionKey: z.string().min(1),
  }),
]);

/**
 * Zod schema for ScenarioAction options.
 */
export const ScenarioActionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  requiresRationale: z.boolean().optional(),
});

/**
 * Zod schema for deterministic ScenarioConsequence records.
 */
export const ScenarioConsequenceSchema = z.object({
  actionId: z.string().min(1),
  summary: z.string().min(1),
  completeTaskIds: z.array(z.string().min(1)).optional(),
  activateTaskIds: z.array(z.string().min(1)).optional(),
  evidenceSummary: z.string().min(1),
  evidenceType: z.enum(['document', 'message', 'decision', 'log']),
  criteriaIds: z.array(z.string().min(1)),
  pointsAwarded: z.number().min(0),
});

/**
 * Zod schema for branching ScenarioNextEventRule definitions.
 */
export const ScenarioNextEventRuleSchema = z.object({
  whenActionId: z.string().min(1),
  targetEventId: z.string().min(1),
  requiredCompletedTaskId: z.string().min(1).optional(),
});

/**
 * Zod schema for RubricCriterion items.
 */
export const RubricCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  competencyCode: z.string().min(1),
  maxPoints: z.number().positive(),
});

/**
 * Zod schema for ScenarioTaskDefinition items.
 */
export const ScenarioTaskDefinitionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  priority: TaskPrioritySchema,
  assignedBy: z.string().min(1),
  dueMinutesFromStart: z.number().min(0),
  startActive: z.boolean().optional(),
  evidenceRequirements: z.array(z.string().min(1)),
  completionActionIds: z.array(z.string().min(1)).optional(),
  maxPoints: z.number().min(0),
});

/**
 * Zod schema for ScenarioEvent nodes.
 */
export const ScenarioEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  sender: z.string().min(1),
  trigger: ScenarioTriggerSchema,
  context: z.string().min(1),
  availableActions: z.array(ScenarioActionSchema).min(1),
  consequences: z.array(ScenarioConsequenceSchema).min(1),
  evidenceRequirements: z.array(z.string().min(1)),
  assessmentCriteria: z.array(z.string().min(1)),
  nextEventRules: z.array(ScenarioNextEventRuleSchema),
});

/**
 * Zod schema validating full declarative Scenario configurations.
 */
export const ScenarioSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    track: SimulationTrackSchema,
    role: z.string().min(1),
    company: z.string().min(1),
    manager: z.string().min(1),
    simulatedStartTime: z.string().datetime(),
    simulatedEndTime: z.string().datetime(),
    initialTasks: z.array(ScenarioTaskDefinitionSchema).min(1),
    events: z.array(ScenarioEventSchema).min(1),
    assessmentRubric: z.array(RubricCriterionSchema).min(1),
    completionConditions: z.object({
      requiredTaskIds: z.array(z.string().min(1)),
      minimumEvidenceCount: z.number().min(0),
    }),
  })
  .refine(
    (scenario) =>
      Date.parse(scenario.simulatedEndTime) >
      Date.parse(scenario.simulatedStartTime),
    {
      message: 'simulatedEndTime must be later than simulatedStartTime.',
    },
  );

/**
 * Zod schema validating persisted EngineSimulationState records.
 */
export const EngineSimulationStateSchema = z.object({
  sessionId: z.string().min(1),
  scenarioId: z.string().min(1),
  studentId: z.string().min(1),
  classGroupId: z.string().min(1),
  track: SimulationTrackSchema,
  scenarioTitle: z.string().min(1),
  companyName: z.string().min(1),
  roleTitle: z.string().min(1),
  managerName: z.string().min(1),
  status: SimulationStatusSchema,
  simulatedStartTime: z.string().datetime(),
  simulatedEndTime: z.string().datetime(),
  simulatedCurrentTime: z.string().datetime(),
  tasks: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      description: z.string().min(1),
      status: EngineTaskStatusSchema,
      priority: TaskPrioritySchema,
      assignedBy: z.string().min(1),
      dueAt: z.string().datetime(),
      evidenceRequirements: z.array(z.string().min(1)),
      completionActionIds: z.array(z.string().min(1)),
      maxPoints: z.number().min(0),
      completedAt: z.string().datetime().optional(),
    }),
  ),
  triggeredEventIds: z.array(z.string().min(1)),
  activeEventIds: z.array(z.string().min(1)),
  resolvedEventIds: z.array(z.string().min(1)),
  decisions: z.array(
    z.object({
      eventId: z.string().min(1),
      actionId: z.string().min(1),
      rationale: z.string().optional(),
      consequenceSummary: z.string().min(1),
      simulatedTimestamp: z.string().datetime(),
    }),
  ),
  evidence: z.array(
    z.object({
      id: z.string().min(1),
      sessionId: z.string().min(1),
      studentId: z.string().min(1),
      sourceEventId: z.string().optional(),
      sourceTaskId: z.string().optional(),
      artifactType: z.enum(['document', 'message', 'decision', 'log']),
      summary: z.string().min(1),
      simulatedTimestamp: z.string().datetime(),
      createdAt: z.string().datetime(),
    }),
  ),
  criteriaScores: z.record(z.string(), z.number().min(0)),
  history: z.array(
    z.object({
      id: z.string().min(1),
      kind: z.enum([
        'lifecycle',
        'clock',
        'task',
        'event',
        'action',
        'evidence',
      ]),
      summary: z.string().min(1),
      simulatedTimestamp: z.string().datetime(),
      realTimestamp: z.string().datetime(),
    }),
  ),
  scoreReleased: z.boolean(),
  startedAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  submittedAt: z.string().datetime().optional(),
});
