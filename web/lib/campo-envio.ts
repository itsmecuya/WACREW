/**
 * Attributes for the reply box while a message is being sent.
 *
 * `disabled` takes the field out of the tab order and the browser moves focus
 * away, so a second message needs an extra click. `readOnly` blocks edits but
 * keeps focus, which is what the composer needs while `sending` is true.
 */
export function atributosDoCampo({
  sending,
  semDestino,
}: {
  sending: boolean;
  semDestino: boolean;
}) {
  return { readOnly: sending, disabled: semDestino };
}
