export type TelemetryEnvironment = 'pilot' | 'qa';

// Only an explicit distribution build can classify new activity as pilot.
export function telemetryEnvironment(mode: string, configured: unknown): TelemetryEnvironment | undefined {
  if (configured !== 'pilot' && configured !== 'qa') return undefined;
  return mode === 'pilot' && configured === 'pilot' ? 'pilot' : 'qa';
}

export function validEnvironment(value: unknown): value is TelemetryEnvironment {
  return value === 'pilot' || value === 'qa';
}
