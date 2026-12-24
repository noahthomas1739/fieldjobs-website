import { useState, type FormEvent } from 'react'

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

function messageFor(control: Control) {
  const { validity } = control
  if (validity.valueMissing) return control.dataset.required || 'Fill this in to continue'
  if (validity.typeMismatch && control.type === 'email') return 'Enter an email address like name@example.com'
  if (validity.typeMismatch && control.type === 'url') return 'Enter a full web address, starting with https://'
  if (validity.tooShort) return `Use at least ${control.getAttribute('minlength')} characters`
  if (validity.patternMismatch) return control.title || 'Check the format of this field'
  return control.validationMessage
}

/**
 * Inline messages driven by the browser's own constraints. Add `data-required`
 * to a control to say what is needed in plain words.
 */
export function useValidation() {
  const [errors, setErrors] = useState<Record<string, string>>({})

  /** Checks every named control, reports problems beside them and focuses the first. */
  function validate(form: HTMLFormElement) {
    const next: Record<string, string> = {}
    let first: Control | null = null
    for (const element of Array.from(form.elements) as Control[]) {
      if (!element.name || !element.validity || element.validity.valid || next[element.name]) continue
      next[element.name] = messageFor(element)
      first ??= element
    }
    setErrors(next)
    first?.focus()
    return !first
  }

  /** Put on the form: a message clears as soon as its field is fixed. */
  function onInput(event: FormEvent<HTMLFormElement>) {
    const control = event.target as Control
    if (errors[control.name] && control.validity?.valid) {
      setErrors(({ [control.name]: _fixed, ...rest }) => rest)
    }
  }

  return { errors, setErrors, validate, onInput }
}
