export type FieldResult<T> = { ok: true; value: T } | { ok: false; error: string };

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_NAME_LENGTH = 100;
export const MAX_AGE = 150;

export function validateFullName(raw: string): FieldResult<string> {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return { ok: false, error: 'Full name cannot be empty.' };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Full name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  }
  return { ok: true, value: trimmed };
}

export function validateAge(raw: string | number): FieldResult<number> {
  const str = typeof raw === 'number' ? String(raw) : raw.trim();
  if (!str) {
    return { ok: false, error: 'Age is required.' };
  }
  if (!/^\d+$/.test(str)) {
    return { ok: false, error: 'Age must be a positive whole number.' };
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num < 1 || num > MAX_AGE) {
    return { ok: false, error: `Enter a valid age between 1 and ${MAX_AGE}.` };
  }
  return { ok: true, value: num };
}

export function validatePassword(password: string): FieldResult<string> {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }
  return { ok: true, value: password };
}

export function validatePasswordMatch(
  password: string,
  confirmPassword: string
): FieldResult<string> {
  if (!confirmPassword) {
    return { ok: false, error: 'Please confirm your password.' };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }
  return { ok: true, value: confirmPassword };
}

export interface ProfileFieldErrors {
  fullName?: string;
  age?: string;
  password?: string;
  confirmPassword?: string;
}

export function validateProfilePasswordFields(input: {
  fullName: string;
  age: string;
  password: string;
  confirmPassword: string;
}): {
  ok: boolean;
  fullName?: string;
  age?: number;
  errors: ProfileFieldErrors;
} {
  const errors: ProfileFieldErrors = {};
  const nameRes = validateFullName(input.fullName);
  const ageRes = validateAge(input.age);
  const pwRes = validatePassword(input.password);
  const confirmRes = validatePasswordMatch(input.password, input.confirmPassword);

  if (!nameRes.ok) errors.fullName = nameRes.error;
  if (!ageRes.ok) errors.age = ageRes.error;
  if (!pwRes.ok) errors.password = pwRes.error;
  if (!confirmRes.ok) errors.confirmPassword = confirmRes.error;

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    fullName: nameRes.ok ? nameRes.value : undefined,
    age: ageRes.ok ? ageRes.value : undefined,
    errors,
  };
}
