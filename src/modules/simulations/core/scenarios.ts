import { BUSINESS_WORKSIM_SCENARIO } from '../business/businessScenario';
import { IT_WORKSIM_SCENARIO } from '../it/itScenario';
import { Scenario } from './types';

/**
 * Built-in declarative scenarios registered with ScenarioService.
 * Each track defines its own scenario independently while executing on the shared engine.
 */
export const BUILT_IN_SCENARIOS: readonly Scenario[] = [
  IT_WORKSIM_SCENARIO,
  BUSINESS_WORKSIM_SCENARIO,
];
