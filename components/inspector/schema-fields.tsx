"use client";

import { FieldError, FieldLabel } from "@/components/inspector/fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { InspectorField } from "@/lib/inspector-types";

type SchemaFieldsProps = {
  fields: InspectorField[];
  values: Record<string, string>;
  errors: Record<string, string>;
  onChange: (name: string, value: string) => void;
};

export function SchemaFields({ fields, values, errors, onChange }: SchemaFieldsProps) {
  if (fields.length === 0) {
    return <p className="text-sm text-muted-foreground">이 항목은 인수가 없습니다.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {fields.map((field) => (
        <SchemaField
          key={field.name}
          field={field}
          value={values[field.name] ?? ""}
          error={errors[field.name]}
          onChange={(value) => onChange(field.name, value)}
        />
      ))}
    </div>
  );
}

function SchemaField({
  field,
  value,
  error,
  onChange,
}: {
  field: InspectorField;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `inspector-field-${field.name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [field.description ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  if (field.kind === "boolean") {
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id} className="font-normal">
          <input
            id={id}
            type="checkbox"
            className="size-4 accent-primary"
            checked={value === "true"}
            onChange={(event) => onChange(event.target.checked ? "true" : "false")}
          />
          {field.label}
        </Label>
        {field.description ? (
          <p id={hintId} className="text-xs text-muted-foreground">
            {field.description}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} required={field.required}>
        {field.label}
      </FieldLabel>
      {field.kind === "enum" ? (
        <Select
          items={(field.options ?? []).map((option) => ({ value: option, label: option }))}
          value={value || null}
          onValueChange={(next) => onChange(next ?? "")}
        >
          <SelectTrigger id={id} className="w-full" aria-invalid={Boolean(error)} aria-describedby={describedBy}>
            <SelectValue placeholder="선택하세요" />
          </SelectTrigger>
          <SelectContent>
            {(field.options ?? []).map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : field.kind === "text" || field.kind === "json" ? (
        <Textarea
          id={id}
          value={value}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          placeholder={field.kind === "json" ? "{}" : "내용을 입력하세요"}
          className={field.kind === "json" ? "min-h-20 font-mono text-xs" : "min-h-20"}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={id}
          type={field.kind === "number" ? "number" : "text"}
          step={field.kind === "number" ? "any" : undefined}
          value={value}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {field.description ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {field.description}
        </p>
      ) : null}
      <FieldError id={errorId} message={error} />
    </div>
  );
}
