// Android only scrolls the line being typed above the keyboard, which can leave the rest of the field and its helper text behind it.
// Scrolls the whole field that has focus into view, so it can be called whenever the keyboard opens or changes height.
export function revealFocusedField(): void {
  const field = document.activeElement?.closest('ion-input, ion-textarea');
  field?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
