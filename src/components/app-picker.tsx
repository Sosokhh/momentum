export interface AppPickerProps {
  selectionId: string;
  header: string;
  onChange: (counts: { apps: number; categories: number; domains: number }) => void;
  onClose: () => void;
}

export function AppPicker(_props: AppPickerProps) {
  return null;
}
