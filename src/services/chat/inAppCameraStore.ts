import { useSyncExternalStore } from 'react';

export type InAppCameraCaptureOutcome =
  | {
      readonly status: 'captured';
      readonly uri: string;
      readonly base64: string;
      readonly width: number;
      readonly height: number;
    }
  | { readonly status: 'pick_gallery' }
  | { readonly status: 'cancelled' };

export interface InAppCameraSnapshot {
  readonly isOpen: boolean;
  readonly inlineHostActive: boolean;
}

let snapshot: InAppCameraSnapshot = {
  isOpen: false,
  inlineHostActive: false,
};

let pendingResolver: ((outcome: InAppCameraCaptureOutcome) => void) | null = null;

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeInAppCamera(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getInAppCameraSnapshot(): InAppCameraSnapshot {
  return snapshot;
}

export function useInAppCameraState(): InAppCameraSnapshot {
  return useSyncExternalStore(subscribeInAppCamera, getInAppCameraSnapshot, getInAppCameraSnapshot);
}

export function setInAppCameraInlineHostActive(active: boolean): void {
  if (snapshot.inlineHostActive === active) {
    return;
  }

  snapshot = {
    ...snapshot,
    inlineHostActive: active,
  };
  emit();
}

export function requestInAppCameraCapture(): Promise<InAppCameraCaptureOutcome> {
  if (pendingResolver !== null) {
    const previous = pendingResolver;
    pendingResolver = null;
    previous({ status: 'cancelled' });
  }

  return new Promise<InAppCameraCaptureOutcome>((resolve) => {
    pendingResolver = resolve;
    snapshot = {
      ...snapshot,
      isOpen: true,
    };
    emit();
  });
}

export function resolveInAppCameraCapture(outcome: InAppCameraCaptureOutcome): void {
  const resolver = pendingResolver;
  pendingResolver = null;

  if (snapshot.isOpen) {
    snapshot = {
      ...snapshot,
      isOpen: false,
    };
    emit();
  }

  resolver?.(outcome);
}
