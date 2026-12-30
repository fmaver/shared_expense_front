/** Los mismos parámetros sin uno: para sacar de la URL un deep link que ya se abrió. */
export function withoutParam(params: URLSearchParams, name: string): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete(name);
  return next;
}
