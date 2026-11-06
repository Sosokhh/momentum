import type { ComponentType } from 'react';

import type { AppPickerProps } from './app-picker';

type SheetProps = {
  familyActivitySelectionId: string;
  headerText?: string;
  style?: object;
  onSelectionChange?: (e: { nativeEvent: { applicationCount: number; categoryCount: number; webDomainCount: number } }) => void;
  onDismissRequest?: () => void;
};

function loadSheet(): ComponentType<SheetProps> | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const lib = require('react-native-device-activity') as typeof import('react-native-device-activity');
    return lib.isAvailable() ? (lib.DeviceActivitySelectionSheetViewPersisted as unknown as ComponentType<SheetProps>) : null;
  } catch {
    return null;
  }
}

const Sheet = loadSheet();

export function AppPicker({ selectionId, header, onChange, onClose }: AppPickerProps) {
  if (!Sheet) return null;
  return (
    <Sheet
      familyActivitySelectionId={selectionId}
      headerText={header}
      style={{ width: 1, height: 1, position: 'absolute' }}
      onSelectionChange={(e) => onChange({ apps: e.nativeEvent.applicationCount, categories: e.nativeEvent.categoryCount, domains: e.nativeEvent.webDomainCount })}
      onDismissRequest={onClose}
    />
  );
}
