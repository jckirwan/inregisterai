/**
 * The code of the signup owner. It is loaded the first time something asks for `signup.start`, and not before.
 * An owner with only data needs no module. This one stands in for what a real signup would set up, such as a form
 * helper that is too large to ship on every page.
 */
export function activate(): void {
  // Nothing to set up in the sample.
}
