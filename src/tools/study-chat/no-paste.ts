/**
 * The student's chat box takes no pasted or dropped text (D-063): the message
 * has to be typed or dictated. Dictation isn't a paste (it sets the draft
 * directly), so it isn't affected.
 */
export function refusePaste(event: { preventDefault(): void }, onRefused: () => void) {
  event.preventDefault();
  onRefused();
}
