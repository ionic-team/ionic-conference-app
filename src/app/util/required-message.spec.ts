import { requiredMessage } from './required-message';

const field = (label: string, invalid: boolean, touched: boolean) => ({ label, control: { invalid, touched } });

describe('requiredMessage', () => {
  it('should give nothing while every field is filled in', () => {
    expect(requiredMessage([field('Username', false, true), field('Password', false, true)])).toBeNull();
  });

  it('should give nothing for empty fields that have not been touched yet', () => {
    expect(requiredMessage([field('Username', true, false), field('Password', true, false)])).toBeNull();
  });

  it('should name the one empty field', () => {
    expect(requiredMessage([field('Username', false, true), field('Password', true, true)])).toBe(
      'Password is required',
    );
  });

  it('should name every empty field in one message', () => {
    expect(requiredMessage([field('Username', true, true), field('Password', true, true)])).toBe(
      'Username and password are required',
    );
  });
});
