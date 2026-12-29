/**
 * Limits of the suspension reason box. The API enforces the real maximum (the
 * `security.suspensionReasonMaxLength` setting, at most 2,000), so the box
 * allows up to that ceiling and the API's answer explains a shorter limit.
 */
export const SUSPENSION_REASON_MIN = 5;
export const SUSPENSION_REASON_MAX = 2000;

export const SUSPENSION_REASON_HINT =
  'Kept for admins only. The user is told their account is suspended and to contact support, never why.';
