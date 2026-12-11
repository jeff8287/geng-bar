const BUTTON_CLASSES = 'px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors '
const CHOSEN_CLASSES = 'bg-bar-gold text-bar-bg border-bar-gold'
const NOT_CHOSEN_CLASSES = 'border-bar-border text-gray-400 hover:text-bar-gold'

interface Option<T> {
  value: T
  label: string
}

interface ChoiceButtonsProps<T> {
  options: Option<T>[]
  value: T | null
  onChange: (value: T | null) => void
}

// One row of options for a single answer. Tapping the chosen option again clears the answer.
export default function ChoiceButtons<T extends string | number>({ options, value, onChange }: ChoiceButtonsProps<T>) {
  return (
    <div className="flex flex-1 gap-2">
      {options.map((option) => {
        const chosen = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => onChange(chosen ? null : option.value)}
            className={'flex-1 ' + BUTTON_CLASSES + (chosen ? CHOSEN_CLASSES : NOT_CHOSEN_CLASSES)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

interface MultiChoiceButtonsProps<T> {
  options: Option<T>[]
  values: T[]
  onChange: (values: T[]) => void
}

// Options for any number of answers. Tapping an option adds it, and tapping it again takes it away.
export function MultiChoiceButtons<T extends string | number>({ options, values, onChange }: MultiChoiceButtonsProps<T>) {
  function toggle(value: T) {
    onChange(values.includes(value) ? values.filter((chosen) => chosen !== value) : [...values, value])
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const chosen = values.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => toggle(option.value)}
            className={
              'px-3 py-2 rounded-lg text-sm font-medium border transition-colors ' +
              (chosen ? CHOSEN_CLASSES : NOT_CHOSEN_CLASSES)
            }
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
