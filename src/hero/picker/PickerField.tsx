import type { Picker } from "./usePicker";

/** The search field both pickers share. */
const PickerField = ({ p, className, placeholder }: { p: Picker; className: string; placeholder: string }) => (
  <input
    ref={p.inputRef}
    className={className}
    type="text"
    role="combobox"
    aria-label="Find a scene"
    aria-expanded={p.open}
    aria-controls={p.listId}
    aria-autocomplete="list"
    aria-activedescendant={p.active === null ? undefined : `${p.listId}-${p.active}`}
    placeholder={placeholder}
    autoComplete="off"
    autoCapitalize="off"
    spellCheck={false}
    enterKeyHint="go"
    value={p.query}
    onFocus={() => p.setOpen(true)}
    onChange={(e) => p.type(e.target.value)}
    onKeyDown={p.onKeyDown}
  />
);

export default PickerField;
