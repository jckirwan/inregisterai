/** A fixture: hands each call to the site's own function. */
export function graphqlConnector(send: (name: string, input: unknown) => Promise<unknown>) {
  return (request: { readonly name: string; readonly input: unknown }): Promise<unknown> => send(request.name, request.input);
}
