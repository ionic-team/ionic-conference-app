export interface RequiredField {
  label: string;
  // An NgModel, or anything else that knows whether it is invalid and touched
  control: { invalid: boolean | null; touched: boolean | null };
}

// One message naming every required field that was left empty, for example "Username and password are required".
// Gives null while every field is filled in or has not been touched yet.
export function requiredMessage(fields: RequiredField[]): string | null {
  const missing = fields.filter(({ control }) => control.invalid && control.touched).map(({ label }) => label);
  if (!missing.length) {
    return null;
  }

  const [first, ...rest] = missing;
  const names = [first, ...rest.map((label) => label.toLowerCase())];
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : first;
  return `${list} ${missing.length > 1 ? 'are' : 'is'} required`;
}
