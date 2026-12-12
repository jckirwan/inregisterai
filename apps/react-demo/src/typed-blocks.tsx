/**
 * Proves the generated `jsx.d.ts`: block elements type-check here, and a wrong setting would not.
 * It is only type-checked (`bun run typecheck`). Nothing imports it.
 */
export function TypedBlocks() {
  return (
    <ir-card emphasis="picked">
      <ir-button label="Save" density="compact" submits="true" onpress={event => event.detail} />
      <ir-icon name="info" framed="true" />
    </ir-card>
  );
}
