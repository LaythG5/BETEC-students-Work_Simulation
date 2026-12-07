import { SimulationStatus, SimulationTrack, UserRole } from '@/src/types';

/**
 * Formats a UserRole enum value into a human-readable label.
 */
export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case UserRole.Student:
      return 'Student';
    case UserRole.Teacher:
      return 'Teacher';
    case UserRole.Admin:
      return 'Administrator';
  }
}

/**
 * Formats a SimulationTrack enum value into its official track title.
 */
export function formatTrackLabel(track: SimulationTrack): string {
  switch (track) {
    case SimulationTrack.IT:
      return 'IT WORKSIM';
    case SimulationTrack.Business:
      return 'Business WORKSIM';
  }
}

/**
 * Formats a SimulationStatus enum value into a clean UI status string.
 */
export function formatSimulationStatus(status: SimulationStatus): string {
  switch (status) {
    case SimulationStatus.NotStarted:
      return 'Not Started';
    case SimulationStatus.Ready:
      return 'Ready';
    case SimulationStatus.InProgress:
      return 'In Progress';
    case SimulationStatus.Paused:
      return 'Paused';
    case SimulationStatus.Completed:
      return 'Completed';
    case SimulationStatus.Submitted:
      return 'Submitted';
    case SimulationStatus.Assessed:
      return 'Assessed';
  }
}

/**
 * Formats an ISO timestamp string into a concise readable date.
 */
export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return 'Unknown date';
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
