import { z } from 'zod';
import { STORAGE_KEYS } from '@/src/app/config/appConfig';
import {
  LocalStorageAdapter,
  StorageAdapter,
  readValidatedStorage,
  writeValidatedStorage,
} from '@/src/services/storage/StorageAdapter';
import { DomainValidationError } from '@/src/utils/errors';
import { EngineSimulationStateSchema } from '../schemas';
import { EngineSimulationState } from '../types';

const SimulationStateRecordMapSchema = z.record(
  z.string(),
  EngineSimulationStateSchema,
);

/**
 * Persistence abstraction for saving and restoring simulation engine states
 * behind a swappable StorageAdapter with strict Zod schema validation.
 */
export class SimulationRepository {
  private readonly storage: StorageAdapter;

  constructor(storage: StorageAdapter = new LocalStorageAdapter()) {
    this.storage = storage;
  }

  /**
   * Loads all valid persisted simulation sessions, rejecting corrupted records safely.
   */
  public loadAllSessions(): Readonly<Record<string, EngineSimulationState>> {
    const raw = this.storage.getItem(STORAGE_KEYS.SIMULATION_ENGINE_STATES);
    if (!raw) {
      return {};
    }

    const validated = readValidatedStorage(
      this.storage,
      STORAGE_KEYS.SIMULATION_ENGINE_STATES,
      SimulationStateRecordMapSchema,
    );

    if (!validated) {
      return {};
    }

    return validated;
  }

  /**
   * Persists a validated simulation engine state under its sessionId.
   */
  public saveSession(state: EngineSimulationState): EngineSimulationState {
    const parsed = EngineSimulationStateSchema.safeParse(state);
    if (!parsed.success) {
      throw new DomainValidationError(
        'Cannot persist invalid simulation session state.',
      );
    }

    const currentMap = this.loadAllSessions();
    const nextMap: Record<string, EngineSimulationState> = {
      ...currentMap,
      [parsed.data.sessionId]: parsed.data,
    };

    writeValidatedStorage(
      this.storage,
      STORAGE_KEYS.SIMULATION_ENGINE_STATES,
      SimulationStateRecordMapSchema,
      nextMap,
    );

    return parsed.data;
  }

  /**
   * Restores a persisted simulation session by ID, throwing DomainValidationError if missing or corrupted.
   */
  public loadSessionById(sessionId: string): EngineSimulationState {
    const raw = this.storage.getItem(STORAGE_KEYS.SIMULATION_ENGINE_STATES);
    if (!raw) {
      throw new DomainValidationError('Simulation session could not be found.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      throw new DomainValidationError(
        'Persisted simulation state is corrupted and cannot be loaded.',
      );
    }

    if (
      typeof parsedJson !== 'object' ||
      parsedJson === null ||
      !(sessionId in parsedJson)
    ) {
      throw new DomainValidationError('Simulation session could not be found.');
    }

    const candidate = (parsedJson as Record<string, unknown>)[sessionId];
    const validated = EngineSimulationStateSchema.safeParse(candidate);
    if (!validated.success) {
      throw new DomainValidationError(
        'Persisted simulation state failed validation and was rejected.',
      );
    }

    return validated.data;
  }

  /**
   * Lists all valid simulation sessions belonging to a specific student.
   */
  public listSessionsForStudent(
    studentId: string,
  ): readonly EngineSimulationState[] {
    const all = Object.values(this.loadAllSessions());
    return all
      .filter((item) => item.studentId === studentId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

/**
 * Default SimulationRepository instance backed by LocalStorageAdapter.
 */
export const simulationRepository = new SimulationRepository();
