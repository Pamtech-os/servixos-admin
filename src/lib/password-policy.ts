/** Mirrors the API's account password rules, so the form can say what is missing before saving. */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 64;

export interface PasswordRule {
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    label: `${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
    test: (p) => p.length >= PASSWORD_MIN_LENGTH && p.length <= PASSWORD_MAX_LENGTH,
  },
  { label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'A number', test: (p) => /\d/.test(p) },
];

/** The first rule the password breaks, or null. The API also refuses common passwords. */
export const firstBrokenRule = (password: string): PasswordRule | null =>
  PASSWORD_RULES.find((rule) => !rule.test(password)) ?? null;
