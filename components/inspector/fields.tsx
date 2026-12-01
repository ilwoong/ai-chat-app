"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { KeyValuePair } from "@/lib/inspector-types";

type StringListEditorProps = {
  label: string;
  description?: string;
  values: string[];
  itemLabel: string;
  addLabel: string;
  onChange: (values: string[]) => void;
};

export function StringListEditor({
  label,
  description,
  values,
  itemLabel,
  addLabel,
  onChange,
}: StringListEditorProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{label}</legend>
      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      {values.map((value, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            aria-label={`${itemLabel} ${index + 1}`}
            value={value}
            spellCheck={false}
            onChange={(event) =>
              onChange(values.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`${itemLabel} ${index + 1} 삭제`}
            onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onChange([...values, ""])}>
        <Plus />
        {addLabel}
      </Button>
    </fieldset>
  );
}

type KeyValueEditorProps = {
  label: string;
  description?: string;
  pairs: KeyValuePair[];
  keyLabel: string;
  valueLabel: string;
  addLabel: string;
  onChange: (pairs: KeyValuePair[]) => void;
};

export function KeyValueEditor({
  label,
  description,
  pairs,
  keyLabel,
  valueLabel,
  addLabel,
  onChange,
}: KeyValueEditorProps) {
  function update(id: string, patch: Partial<KeyValuePair>) {
    onChange(pairs.map((pair) => (pair.id === id ? { ...pair, ...patch } : pair)));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{label}</legend>
      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      {pairs.map((pair) => (
        <div key={pair.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] gap-2">
          <Input
            aria-label={keyLabel}
            placeholder={keyLabel}
            value={pair.key}
            spellCheck={false}
            onChange={(event) => update(pair.id, { key: event.target.value })}
          />
          <Input
            aria-label={valueLabel}
            placeholder={valueLabel}
            value={pair.value}
            spellCheck={false}
            onChange={(event) => update(pair.id, { value: event.target.value })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`${pair.key || keyLabel} 삭제`}
            onClick={() => onChange(pairs.filter((item) => item.id !== pair.id))}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => onChange([...pairs, { id: crypto.randomUUID(), key: "", value: "" }])}
      >
        <Plus />
        {addLabel}
      </Button>
    </fieldset>
  );
}

export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-destructive" role="alert">
      {message}
    </p>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  required = false,
}: {
  htmlFor: string;
  children: string;
  required?: boolean;
}) {
  return (
    <Label htmlFor={htmlFor}>
      {children}
      {required ? <span className="text-destructive">*</span> : null}
    </Label>
  );
}
