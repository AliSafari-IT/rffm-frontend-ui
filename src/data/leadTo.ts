/** Brings the person to a field: it comes into view and gets the focus. */
export function leadTo(field: string) {
  const element = document.getElementById(field)
  const input = element?.matches('input, select, button')
    ? element
    : element?.querySelector<HTMLElement>('input:not(:disabled), select, button')
  element?.scrollIntoView?.({ block: 'center' })
  input?.focus({ preventScroll: true })
}
