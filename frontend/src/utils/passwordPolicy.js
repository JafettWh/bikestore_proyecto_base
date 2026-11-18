export function isPasswordLengthValid(password) {
  return password.length >= 8 && new TextEncoder().encode(password).length <= 72;
}
