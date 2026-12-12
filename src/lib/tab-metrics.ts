import { space } from './theme';

export const TAB_BAR_HEIGHT = 66;

export function tabBarBottom(bottomInset: number) {
  return Math.max(bottomInset, space.md);
}

export function tabFadeHeight(bottomInset: number) {
  return tabBarBottom(bottomInset) + TAB_BAR_HEIGHT + space.xl;
}
