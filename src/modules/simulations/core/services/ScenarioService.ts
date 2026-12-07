import { SimulationTrack } from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';
import { BUILT_IN_SCENARIOS } from '../scenarios';
import { ScenarioSchema } from '../schemas';
import { Scenario } from '../types';

/**
 * Registry and Zod validator for declarative Scenario definitions.
 */
export class ScenarioService {
  private readonly scenarios = new Map<string, Scenario>();

  constructor(initialScenarios: readonly Scenario[] = BUILT_IN_SCENARIOS) {
    for (const scenario of initialScenarios) {
      this.registerScenario(scenario);
    }
  }

  /**
   * Validates and registers a scenario blueprint without executing dynamic code.
   */
  public registerScenario(rawScenario: unknown): Scenario {
    const parsed = ScenarioSchema.safeParse(rawScenario);
    if (!parsed.success) {
      const detail = parsed.error.issues[0]?.message ?? 'Invalid scenario schema.';
      throw new DomainValidationError(`Invalid scenario definition: ${detail}`);
    }
    this.scenarios.set(parsed.data.id, parsed.data);
    return parsed.data;
  }

  /**
   * Lists all validated scenarios, optionally filtered by simulation track.
   */
  public listScenarios(track?: SimulationTrack): readonly Scenario[] {
    const all = Array.from(this.scenarios.values());
    return track ? all.filter((s) => s.track === track) : all;
  }

  /**
   * Retrieves a validated scenario by ID or throws DomainValidationError if absent.
   */
  public getScenarioById(scenarioId: string): Scenario {
    const found = this.scenarios.get(scenarioId);
    if (!found) {
      throw new DomainValidationError(`Scenario "${scenarioId}" could not be found.`);
    }
    return found;
  }

  /**
   * Finds the primary registered scenario for a simulation track.
   */
  public getDefaultScenarioForTrack(track: SimulationTrack): Scenario {
    const match = this.listScenarios(track)[0];
    if (!match) {
      throw new DomainValidationError(
        `No scenario is registered for track "${track}".`,
      );
    }
    return match;
  }
}

/**
 * Default ScenarioService instance preloaded with validated built-in scenarios.
 */
export const scenarioService = new ScenarioService();
